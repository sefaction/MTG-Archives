export const ACCOUNT_NAME_LIMIT = 120;
export const ACCOUNT_EMAIL_LIMIT = 254;

type AccountNames = { username: string; displayName: string; email: string | null };

export function accountNames(input: AccountNames): { error: string } | { value: AccountNames } {
  const username = input.username.trim();
  const displayName = input.displayName.trim() || username;
  const email = input.email?.trim().toLowerCase() || null;
  if (!username) return { error: "Username is required." };
  if (username.length > ACCOUNT_NAME_LIMIT || displayName.length > ACCOUNT_NAME_LIMIT)
    return { error: `Username and display name must each be at most ${ACCOUNT_NAME_LIMIT} characters.` };
  if (email && email.length > ACCOUNT_EMAIL_LIMIT)
    return { error: `Email must be at most ${ACCOUNT_EMAIL_LIMIT} characters.` };
  return { value: { username, displayName, email } };
}

export function publicNameInput(value: string): { error: string } | { value: string | null } {
  const name = value.trim();
  if (name.length > ACCOUNT_NAME_LIMIT)
    return { error: `Public display name must be at most ${ACCOUNT_NAME_LIMIT} characters.` };
  return { value: name || null };
}
