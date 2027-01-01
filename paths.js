// StackBlitz tries to save everything outside node_modules with the project, and
// fails with "413 Content Too Large" if WordPress is there.
export const target = 'node_modules/.wordpress';
export const temp = 'node_modules/.wordpress.tmp';
export const saveFile = 'saved-content.json';
// What `npm run save` keeps, relative to the WordPress folder.
export const contentDirs = ['wp-content/database', 'wp-content/uploads'];
