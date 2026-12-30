'use client'

import * as React from 'react'
import { toast } from 'sonner'

import { restoreChat } from '@/app/actions'
import { Button } from '@/components/ui/button'
import { type ArchivedChat } from '@/lib/types'

interface ArchivedChatsProps {
  chats: ArchivedChat[]
  onRestore: (id: string) => void
}

export function ArchivedChats({ chats, onRestore }: ArchivedChatsProps) {
  const [isPending, startTransition] = React.useTransition()

  if (!chats.length) {
    return <p className="p-8 text-center text-sm text-muted-foreground">No archived chats</p>
  }

  return (
    <ul className="space-y-2 px-2">
      {chats.map(chat => (
        <li key={chat.id} className="flex h-8 items-center justify-between pl-2 text-sm">
          <span className="truncate" title={chat.title}>
            {chat.title}
          </span>
          <Button
            variant="ghost"
            className="h-7 shrink-0 px-2"
            disabled={isPending}
            onClick={() =>
              startTransition(async () => {
                const result = await restoreChat(chat.id)
                if (result && 'error' in result) {
                  toast.error(result.error)
                  return
                }
                onRestore(chat.id)
                toast.success('Chat restored')
              })
            }
          >
            Restore
          </Button>
        </li>
      ))}
    </ul>
  )
}
