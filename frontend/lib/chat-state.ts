// The sorted set user:chat:<user id> marks each chat: active:, archived:, or, from earlier versions, deleted:.
export function isHidden(members: string[], id: string) {
  return members.includes(`archived:chat:${id}`) || members.includes(`deleted:chat:${id}`)
}
