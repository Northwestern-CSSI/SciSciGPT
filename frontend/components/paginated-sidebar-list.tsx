'use client'

import { useState, useCallback, useEffect } from 'react'
import { archiveAllChats, getArchivedChats, getChatsClient } from '@/app/actions'
import { ArchiveAll } from '@/components/archive-all'
import { ArchivedChats } from '@/components/archived-chats'
import { SidebarItems } from '@/components/sidebar-items'
import { ThemeToggle } from '@/components/theme-toggle'
import { Button } from '@/components/ui/button'
import { IconArchive } from '@/components/ui/icons'
import { type ArchivedChat, type Chat } from '@/lib/types'

interface PaginatedSidebarListProps {
  userId?: string
  initialChats: Chat[]
  totalCount: number
}

export function PaginatedSidebarList({ userId, initialChats, totalCount }: PaginatedSidebarListProps) {
  const [chats, setChats] = useState<Chat[]>(initialChats)
  const [loading, setLoading] = useState(false)
  const [hasMore, setHasMore] = useState(initialChats.length < totalCount)
  const [offset, setOffset] = useState(20)
  const [archived, setArchived] = useState<ArchivedChat[] | null>(null) // null: the chat list is shown

  const loadMoreChats = useCallback(async () => {
    if (loading || !hasMore || !userId) return

    setLoading(true)
    try {
      const newChats = await getChatsClient(userId, 20, offset)
      if (newChats && Array.isArray(newChats)) {
        setChats(prev => {
          const updatedChats = [...prev, ...newChats]
          setHasMore(updatedChats.length < totalCount)
          return updatedChats
        })
        setOffset(prev => prev + newChats.length)
      }
    } catch (error) {
      console.error('Failed to load more chats:', error)
    } finally {
      setLoading(false)
    }
  }, [userId, offset, loading, hasMore, totalCount])

  const handleScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    const { scrollTop, scrollHeight, clientHeight } = e.currentTarget
    if (scrollHeight - scrollTop <= clientHeight + 100 && hasMore && !loading) {
      loadMoreChats()
    }
  }, [loadMoreChats, hasMore, loading])

  const handleRemove = useCallback((chatId: string) => {
    setChats(prev => prev.filter(chat => chat.id !== chatId))
  }, [])

  const handleShare = useCallback((chatId: string, updatedChat: Chat) => {
    setChats(prev => prev.map(chat => 
      chat.id === chatId ? { ...chat, ...updatedChat } : chat
    ))
  }, [])

  const handleAddChat = useCallback((newChat: Chat) => {
    setChats(prev => {
      if (prev.some(chat => chat.id === newChat.id)) {
        return prev
      }
      return [newChat, ...prev]
    })
  }, [])

  const refreshChats = useCallback(async () => {
    if (!userId || loading) return
    
    try {
      const freshChats = await getChatsClient(userId, Math.max(20, chats.length + 1), 0)
      setChats(freshChats)
    } catch (error) {
      console.error('Failed to refresh chats:', error)
    }
  }, [userId, loading, chats.length])

  const handleRestore = useCallback((chatId: string) => {
    setArchived(prev => prev && prev.filter(chat => chat.id !== chatId))
    refreshChats()
  }, [refreshChats])

  useEffect(() => {
    const handleFocus = () => {
      refreshChats()
    }

    window.addEventListener('focus', handleFocus)
    
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        refreshChats()
      }
    }
    
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      window.removeEventListener('focus', handleFocus)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [refreshChats])

  useEffect(() => {
    const handleNewChat = (e: CustomEvent) => {
      const newChatData = e.detail
      if (newChatData && newChatData.id) {
        handleAddChat(newChatData)
      }
    }

    window.addEventListener('newChatAdded', handleNewChat as EventListener)
    
    return () => {
      window.removeEventListener('newChatAdded', handleNewChat as EventListener)
    }
  }, [handleAddChat])

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <div className="flex-1 overflow-auto" onScroll={archived ? undefined : handleScroll}>
        {archived ? (
          <ArchivedChats chats={archived} onRestore={handleRestore} />
        ) : chats?.length ? (
          <div className="space-y-2 px-2">
            <SidebarItems 
              chats={chats} 
              onRemove={handleRemove}
              onShare={handleShare}
            />
            {loading && (
              <div className="flex items-center justify-center py-4">
                <div className="animate-spin rounded-full size-6 border-b-2 border-gray-900 dark:border-gray-100"></div>
              </div>
            )}
            {!hasMore && chats.length > 0 && (
              <div className="text-center py-4 text-sm text-muted-foreground">
                No more chats to load
              </div>
            )}
          </div>
        ) : (
          <div className="p-8 text-center">
            <p className="text-sm text-muted-foreground">No chat history</p>
          </div>
        )}
      </div>
      <div className="px-2 pt-2">
        <Button
          variant="ghost"
          className="h-8 w-full justify-start px-2 text-muted-foreground"
          onClick={async () => setArchived(archived ? null : await getArchivedChats())}
        >
          <IconArchive className="mr-2" />
          {archived ? 'Back to chats' : 'Archived chats'}
        </Button>
      </div>
      <div className="flex items-center justify-between p-4">
        <ThemeToggle />
        <ArchiveAll
          archiveAllChats={archiveAllChats}
          isEnabled={!archived && chats?.length > 0}
          onArchived={() => setChats([])}
        />
      </div>
    </div>
  )
}
