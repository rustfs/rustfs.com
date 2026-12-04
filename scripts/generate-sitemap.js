#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

// Configuration
const BASE_URL = 'https://rustfs.com'
const OUT_DIR = 'out'
const SITEMAP_OUTPUT = 'out/sitemap.xml'
// `/en/` and `/zh/` are permanent redirects, not pages. `/contact/` duplicates `/contact-us/`.
const EXCLUDED_URLS = new Set([
  '/404/',
  '/_not-found/',
  '/en/',
  '/zh/',
  '/contact/',
])

// Page priority configuration
const PAGE_PRIORITIES = {
  '/': 1.0,
  '/download/': 0.9,
}

// Page change frequency configuration
const PAGE_CHANGE_FREQ = {
  '/': 'weekly',
  '/download/': 'monthly',
}


/**
 * Get the last git commit date for a given directory/file path.
 * Falls back to current time if git is unavailable or path is untracked.
 */
function getGitLastMod(filePath) {
  try {
    const result = execSync(
      `git log -1 --format=%cI -- "${filePath}"`,
      { encoding: 'utf8', timeout: 3000 }
    ).trim();
    if (result) return result;
  } catch {
    // git not available or path not in repo; fall through
  }
  return new Date().toISOString();
}

const URL_SOURCE_MAP = {
  '/': ['app/page.tsx', 'app/layout.tsx'],
  '/download/': ['app/download/page.tsx'],
  '/download/server/': ['app/download/server/page.tsx'],
  '/download/cli/': ['app/download/cli/page.tsx'],
  '/pricing/': ['app/pricing/page.tsx'],
  '/about/': ['app/about/page.tsx'],
}

function urlToSourcePath(url) {
  if (URL_SOURCE_MAP[url]) return URL_SOURCE_MAP[url];
  if (url.startsWith('/blog/tag/')) {
    return ['app/blog/tag/[tag]/page.tsx', 'content/blog'];
  }
  if (url.startsWith('/blog/') && url !== '/blog/') {
    const slug = url.replace('/blog/', '').replace(/\/$/, '');
    // Blog dirs are content/blog/<date>-<slug>/index.mdx
    const matchingDirs = fs.existsSync('content/blog')
      ? fs.readdirSync('content/blog').filter(d => d.endsWith(slug))
      : [];
    if (matchingDirs.length > 0) {
      return [`content/blog/${matchingDirs[0]}/index.mdx`];
    }
    return [`content/blog/${slug}/index.mdx`, `app${url}page.tsx`];
  }
  if (url.startsWith('/knowledge-center/') && url !== '/knowledge-center/') {
    const slug = url.replace('/knowledge-center/', '').replace(/\/$/, '');
    const matchingDirs = fs.existsSync('content/knowledge-center')
      ? fs.readdirSync('content/knowledge-center').filter(d => d.endsWith(slug))
      : [];
    if (matchingDirs.length > 0) {
      return [`content/knowledge-center/${matchingDirs[0]}/index.mdx`];
    }
    return [`content/knowledge-center/${slug}/index.mdx`];
  }
  if (url.startsWith('/product/')) {
    return [`app${url}page.tsx`];
  }
  return [`app${url}page.tsx`];
}

function getLastMod(url) {
  const sourcePaths = urlToSourcePath(url);
  let latestTimestamp = null;
  for (const src of sourcePaths) {
    if (!fs.existsSync(src)) continue;
    const parsed = Date.parse(getGitLastMod(src));
    if (!Number.isNaN(parsed) && (latestTimestamp === null || parsed > latestTimestamp)) {
      latestTimestamp = parsed;
    }
  }
  return new Date(latestTimestamp ?? Date.now()).toISOString();
}

// Scan directory and generate URL list
function scanDirectory(dirPath, basePath = '') {
  const urls = []

  try {
    const items = fs.readdirSync(dirPath)

    for (const item of items) {
      const fullPath = path.join(dirPath, item)
      const relativePath = path.join(basePath, item)
      const stat = fs.statSync(fullPath)

      if (stat.isDirectory()) {
        // Recursively scan subdirectories
        urls.push(...scanDirectory(fullPath, relativePath))
      } else if (item === 'index.html') {
        // Found index.html file, generate corresponding URL
        const urlPath = basePath === '' ? '/' : `/${basePath.replace(/\\/g, '/')}/`
        urls.push(urlPath)
      }
    }
  } catch (error) {
    console.error(`Error scanning directory ${dirPath}:`, error)
  }

  return urls
}

function pageHtmlPath(url) {
  if (url === '/') return path.join(OUT_DIR, 'index.html')
  const relative = url.replace(/^\//, '').replace(/\/$/, '')
  return path.join(OUT_DIR, relative, 'index.html')
}

function htmlHasNoindex(html) {
  const robotsMeta = /<meta\b[^>]*>/gi
  const tags = html.match(robotsMeta) ?? []

  return tags.some((tag) => {
    const isRobots = /\bname=["'](?:robots|googlebot)["']/i.test(tag)
    const noindex = /\bcontent=["'][^"']*\bnoindex\b/i.test(tag)
    return isRobots && noindex
  })
}

function isNoindexUrl(url) {
  const filePath = pageHtmlPath(url)
  if (!fs.existsSync(filePath)) return false
  return htmlHasNoindex(fs.readFileSync(filePath, 'utf8'))
}

// Get page priority
function getPagePriority(url) {
  return PAGE_PRIORITIES[url] || 0.5
}

// Get page change frequency
function getPageChangeFreq(url) {
  return PAGE_CHANGE_FREQ[url] || 'monthly'
}

// Generate sitemap XML
function generateSitemap(urls) {
  let xml = '<?xml version="1.0" encoding="UTF-8"?>\n'
  xml += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'

  for (const url of urls) {
    const lastmod = getLastMod(url)
    xml += '  <url>\n'
    xml += `    <loc>${BASE_URL}${url}</loc>\n`
    xml += `    <lastmod>${lastmod}</lastmod>\n`
    xml += `    <changefreq>${getPageChangeFreq(url)}</changefreq>\n`
    xml += `    <priority>${getPagePriority(url)}</priority>\n`
    xml += '  </url>\n'
  }

  xml += '</urlset>'

  return xml
}

// Validate generated sitemap
function validateSitemap(sitemap) {
  // Check if contains necessary XML declaration and root element
  if (!sitemap.includes('<?xml version="1.0" encoding="UTF-8"?>')) {
    throw new Error('Missing XML declaration')
  }

  if (!sitemap.includes('<urlset')) {
    throw new Error('Missing urlset root element')
  }

  // Check URL count
  const urlCount = (sitemap.match(/<url>/g) || []).length
  if (urlCount === 0) {
    throw new Error('No URLs found in sitemap')
  }

  for (const url of EXCLUDED_URLS) {
    if (sitemap.includes(`<loc>${BASE_URL}${url}</loc>`)) {
      throw new Error(`Excluded URL found in sitemap: ${url}`)
    }
  }

  return true
}

// Main function
function main() {
  console.log('🔍 Scanning out directory for static files...')

  // Check if out directory exists
  if (!fs.existsSync(OUT_DIR)) {
    console.error('❌ Out directory not found. Please run "pnpm run build" first.')
    process.exit(1)
  }

  // Scan directory to get all URLs
  const scannedUrls = scanDirectory(OUT_DIR).filter(url => !EXCLUDED_URLS.has(url))
  const noindexUrls = scannedUrls.filter((url) => isNoindexUrl(url))
  const urls = scannedUrls.filter((url) => !noindexUrls.includes(url))

  if (noindexUrls.length > 0) {
    console.log(`🚫 Omitting ${noindexUrls.length} noindex URLs:`)
    noindexUrls.forEach(url => console.log(`   ${url}`))
  }

  if (urls.length === 0) {
    console.log('⚠️  No URLs found in out directory.')
    return
  }

  console.log(`📝 Found ${urls.length} URLs:`)
  urls.forEach(url => console.log(`   ${url}`))

  console.log('🕐 Fetching git commit dates for realistic lastmod values...');

  // Generate sitemap
  const sitemap = generateSitemap(urls)

  // Validate sitemap
  try {
    validateSitemap(sitemap)
    console.log('✅ Sitemap validation passed')
  } catch (error) {
    console.error('❌ Sitemap validation failed:', error.message)
    process.exit(1)
  }

  // Write to file
  try {
    fs.writeFileSync(SITEMAP_OUTPUT, sitemap, 'utf8')
    console.log(`✅ Sitemap generated successfully at ${SITEMAP_OUTPUT}`)
    console.log(`🌐 Sitemap URL: ${BASE_URL}/sitemap.xml`)
    console.log(`📊 Total URLs: ${urls.length}`)
  } catch (error) {
    console.error('❌ Error writing sitemap:', error)
    process.exit(1)
  }
}

// Run script
const isMainModule = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href

if (isMainModule) {
  main()
}

export { generateSitemap, htmlHasNoindex, scanDirectory, validateSitemap }
