/** Test clients may inspect Set-Cookie; application JavaScript cannot. */
export async function readSessionResponse(response: Response): Promise<any> {
  const data = await response.json();
  const cookie = response.headers.get('set-cookie')?.match(/(?:^|,\s*)uniknow_session=([^;]+)/)?.[1];
  if (cookie) data.token = decodeURIComponent(cookie);
  return data;
}
