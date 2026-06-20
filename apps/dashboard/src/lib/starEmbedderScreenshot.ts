import 'server-only';

import puppeteer, { type Browser, type Page } from 'puppeteer';

let browser: Browser | null = null;
let screenshotQueue: Promise<void> = Promise.resolve();

async function getBrowser() {
	if (browser?.connected) return browser;

	browser = await puppeteer.launch({
		headless: true,
		protocolTimeout: 25_000,
		args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--no-zygote']
	});
	browser.on('disconnected', () => {
		browser = null;
	});
	return browser;
}

async function closeBrowser() {
	const current = browser;
	browser = null;
	if (!current) return;
	await current.close().catch(() => current.process()?.kill('SIGKILL'));
}

async function screenshotOnce(url: string) {
	const current = await getBrowser();
	let page: Page | null = null;

	try {
		page = await current.newPage();
		page.setDefaultTimeout(15_000);
		page.setDefaultNavigationTimeout(15_000);
		await page.setViewport({ width: 640, height: 1600, deviceScaleFactor: 3 });
		await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 15_000 });
		await page.waitForSelector('[data-render-ready="true"]', { timeout: 15_000 });
		await page.evaluate(() => document.fonts.ready);
		await waitForImages(page);

		const element = await page.$('.star-render-frame');
		if (!element) throw new Error('StarEmbedder render frame not found.');

		const result = await element.screenshot({ type: 'png' });
		return Buffer.isBuffer(result) ? result : Buffer.from(result);
	} finally {
		await page?.close().catch(() => undefined);
	}
}

async function waitForImages(page: Page) {
	await page.evaluate(() =>
		Promise.all(
			Array.from(document.images).map((image) => {
				if (image.complete) return Promise.resolve();
				return new Promise<void>((resolve) => {
					const timer = setTimeout(resolve, 6_000);
					image.onload = () => {
						clearTimeout(timer);
						resolve();
					};
					image.onerror = () => {
						clearTimeout(timer);
						resolve();
					};
				});
			})
		)
	);
}

async function screenshotImpl(url: string) {
	let lastError: unknown;

	for (let attempt = 0; attempt < 2; attempt++) {
		try {
			return await screenshotOnce(url);
		} catch (error) {
			lastError = error;
			await closeBrowser();
		}
	}

	throw lastError;
}

export function screenshotStarEmbedderRender(url: string) {
	const task = screenshotQueue.then(() => screenshotImpl(url));
	screenshotQueue = task.then(
		() => undefined,
		() => undefined
	);
	return task;
}
