// A digit-only entry is a Telegram user id: usernames must start with a letter.
export function includesUser(
  list: readonly (string | number)[] | undefined,
  username: string | undefined,
  userId?: number,
): boolean {
  if (!list) return false;
  const name = username?.toLowerCase();
  return list.some((u) => {
    const entry = String(u).toLowerCase();
    return /^\d+$/.test(entry) ? entry === String(userId) : entry === name;
  });
}
