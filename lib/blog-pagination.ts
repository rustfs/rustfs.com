// The front page displays one feature and three recent posts before its archive.
export const LEAD_POSTS = 4;
export const POSTS_PER_PAGE = 5;

export function archivePageCount(total: number) {
  return Math.max(1, Math.ceil((total - LEAD_POSTS) / POSTS_PER_PAGE));
}

export function archivePath(page: number) {
  return page === 1 ? "/blog/" : `/blog/page/${page}/`;
}
