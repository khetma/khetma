/** Something a person wrote, such as a name. Marked as Arabic when it is, so a screen reader set to English says it right. */
export const UserText = ({ children, className }: { children: string; className?: string }) => (
  <bdi lang={/\p{Script=Arabic}/u.test(children) ? 'ar' : undefined} className={className}>{children}</bdi>
)
