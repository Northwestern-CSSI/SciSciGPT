'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { kv } from '@vercel/kv'

import { auth } from '@/auth'
import { type ArchivedChat, type Chat } from '@/lib/types'
import { isHidden } from '@/lib/chat-state'

export async function getChats(userId?: string | null, limit = 20, offset = 0) {
  if (!userId) {
    return []
  }

  try {
    const allChats: string[] = await kv.zrange(`user:chat:${userId}`, 0, -1, {
      rev: true
    })

    const activeChats = allChats.filter(chat => 
      chat.startsWith('active:') || (!chat.includes(':chat:'))
    )

    const paginatedChats = activeChats.slice(offset, offset + limit)

    if (paginatedChats.length === 0) {
      return []
    }

    const pipeline = kv.pipeline()
    for (const chat of paginatedChats) {
      const parts = chat.split(':')
      const chatKey = parts[0] === 'active' ? parts.slice(1).join(':') : chat
      pipeline.hgetall(chatKey)
    }

    const results = await pipeline.exec()

    return (results as Chat[]).filter(chat => chat)
  } catch (error) {
    return []
  } 

  return []
}

export async function getChat(id: string, userId: string) {
  const chat = await kv.hgetall<Chat>(`chat:${id}`)

  if (!chat || (userId && chat.userId !== userId)) {
    return null
  }

  const chats = await kv.zrange<string[]>(`user:chat:${userId}`, 0, -1)
  if (isHidden(chats, id)) {
    return null
  }

  return chat
}

// An archived chat leaves the list and its share link stops working. It stays in the
// database with its date, so that restoreChat puts it back in its place.
export async function archiveChat({ id, path }: { id: string; path: string }) {
  const session = await auth()

  if (!session) {
    return {
      error: 'Unauthorized'
    }
  }

  //Convert uid to string for consistent comparison with session.user.id
  const uid = String(await kv.hget(`chat:${id}`, 'userId'))

  if (uid !== session?.user?.id) {
    return {
      error: 'Unauthorized'
    }
  }

  const key = `user:chat:${session.user.id}`
  const score =
    (await kv.zscore(key, `active:chat:${id}`)) ??
    (await kv.zscore(key, `chat:${id}`)) ??
    Date.now()

  const pipeline = kv.pipeline()
  pipeline.zadd(key, { score, member: `archived:chat:${id}` })
  pipeline.zrem(key, `active:chat:${id}`, `chat:${id}`)
  await pipeline.exec()

  revalidatePath('/')
  return revalidatePath(path)
}

export async function archiveAllChats() {
  const session = await auth()

  if (!session?.user?.id) {
    return {
      error: 'Unauthorized'
    }
  }

  const key = `user:chat:${session.user.id}`
  const entries = await kv.zrange<(string | number)[]>(key, 0, -1, {
    withScores: true
  })

  const pipeline = kv.pipeline()
  let count = 0

  for (let i = 0; i < entries.length; i += 2) {
    const member = String(entries[i])
    const chatKey = member.replace(/^active:/, '')
    if (!chatKey.startsWith('chat:')) continue

    pipeline.zadd(key, {
      score: Number(entries[i + 1]),
      member: `archived:${chatKey}`
    })
    pipeline.zrem(key, member)
    count++
  }

  if (count) await pipeline.exec()

  revalidatePath('/')
}

export async function restoreChat(id: string) {
  const session = await auth()

  if (!session?.user?.id) {
    return {
      error: 'Unauthorized'
    }
  }

  const key = `user:chat:${session.user.id}`
  const score = await kv.zscore(key, `archived:chat:${id}`)

  if (score === null) {
    return {
      error: 'Chat not found'
    }
  }

  const pipeline = kv.pipeline()
  pipeline.zadd(key, { score, member: `active:chat:${id}` })
  pipeline.zrem(key, `archived:chat:${id}`)
  await pipeline.exec()

  revalidatePath('/')
}

export async function getArchivedChats(): Promise<ArchivedChat[]> {
  const session = await auth()

  if (!session?.user?.id) {
    return []
  }

  const prefix = 'archived:chat:'
  const members = await kv.zrange<string[]>(`user:chat:${session.user.id}`, 0, -1, {
    rev: true
  })
  const ids = members
    .filter(member => member.startsWith(prefix))
    .map(member => member.slice(prefix.length))

  if (!ids.length) {
    return []
  }

  const pipeline = kv.pipeline()
  for (const id of ids) {
    pipeline.hget(`chat:${id}`, 'title')
  }
  const titles = await pipeline.exec()

  return ids.map((id, index) => ({ id, title: String(titles[index] ?? 'Untitled') }))
}

export async function getSharedChat(id: string) {
  const chat = await kv.hgetall<Chat>(`chat:${id}`)

  if (!chat || !chat.sharePath) {
    return null
  }
  
  const chats = await kv.zrange<string[]>(`user:chat:${chat.userId}`, 0, -1)
  if (isHidden(chats, id)) {
    return null
  }
  return chat
}

export async function shareChat(id: string) {
  const session = await auth()

  if (!session?.user?.id) {
    return {
      error: 'Unauthorized'
    }
  }

  const chat = await kv.hgetall<Chat>(`chat:${id}`)

  if (!chat || chat.userId !== session.user.id) {
    return {
      error: 'Something went wrong'
    }
  }

  const chats = await kv.zrange<string[]>(`user:chat:${session.user.id}`, 0, -1)
  if (isHidden(chats, id)) {
    return {
      error: 'Chat not found'
    }
  }

  const payload = {
    ...chat,
    sharePath: `/share/${chat.id}`
  }

  await kv.hmset(`chat:${chat.id}`, payload)

  return payload
}

export async function saveChat(chat: Chat) {
  const session = await auth()

  if (session && session.user) {
    const pipeline = kv.pipeline()
    pipeline.hmset(`chat:${chat.id}`, chat)
    pipeline.zadd(`user:chat:${chat.userId}`, {
      score: Date.now(),
      member: `active:chat:${chat.id}`
    })
    // A chat that goes on in another tab is no longer archived
    pipeline.zrem(`user:chat:${chat.userId}`, `archived:chat:${chat.id}`)
    await pipeline.exec()
  } else {
    return
  }
}

export async function appendClientInfo(chatId: string, clientInfo: Record<string, string>) {
  const session = await auth()

  if (session && session.user) {
    const existingChat = await kv.hgetall<Chat>(`chat:${chatId}`)
    
    if (existingChat && existingChat.userId === session.user.id) {
      let existingHistory: Record<string, string>[] = []
      if (existingChat.clientInfoHistory) {
        try {
          existingHistory = typeof existingChat.clientInfoHistory === 'string' 
            ? JSON.parse(existingChat.clientInfoHistory)
            : existingChat.clientInfoHistory
        } catch (e) {
          existingHistory = []
        }
      }
      
      const updatedHistory = [...existingHistory, clientInfo]
      await kv.hset(`chat:${chatId}`, { clientInfoHistory: JSON.stringify(updatedHistory) })
    }
  }
}

export async function refreshHistory(path: string) {
  redirect(path)
}

export async function getChatsClient(userId: string, limit: number, offset: number) {
  'use server'
  const chats = await getChats(userId, limit, offset)
  return chats
}

export async function getTotalChatsCount(userId?: string | null) {
  'use server'
  if (!userId) {
    return 0
  }

  try {
    const chats: string[] = await kv.zrange(`user:chat:${userId}`, 0, -1)
    const activeChats = chats.filter(chat => 
      chat.startsWith('active:') || (!chat.includes(':chat:'))
    )
    return activeChats.length
  } catch (error) {
    return 0
  }
}

export async function getMissingKeys() {
  return []
}
