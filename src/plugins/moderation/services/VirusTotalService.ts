import { createHash } from 'crypto';

const baseUrl = 'https://www.virustotal.com/api/v3';

export class VirusTotalService {
	public getUrlId(link: string) {
		return Buffer.from(link).toString('base64url');
	}

	public ensureApiKey() {
		const apiKey = process.env.VIRUSTOTAL_API_KEY;
		if (!apiKey) throw new Error('VirusTotal API key is not configured.');
		return apiKey;
	}

	public async fetchIp(address: string) {
		return this.request(`/ip_addresses/${encodeURIComponent(address)}`);
	}

	public async fetchDomain(name: string) {
		return this.request(`/domains/${encodeURIComponent(name)}`);
	}

	public async fetchUrlReport(link: string) {
		await this.request('/urls', { method: 'POST', body: new URLSearchParams({ url: link }) });
		return this.request(`/urls/${this.getUrlId(link)}`);
	}

	public async fetchExistingFile(hash: string) {
		return this.request(`/files/${hash}`);
	}

	public async uploadFile(buffer: Buffer, filename: string) {
		const formData = new FormData();
		formData.append('file', new Blob([new Uint8Array(buffer)]), filename.replace(/[^a-zA-Z0-9._-]/g, '_'));
		return this.request('/files', { method: 'POST', body: formData });
	}

	public calculateFileHashes(buffer: Buffer) {
		return {
			sha256: createHash('sha256').update(buffer).digest('hex'),
			md5: createHash('md5').update(buffer).digest('hex'),
			sha1: createHash('sha1').update(buffer).digest('hex')
		};
	}

	private async request<T = unknown>(path: string, init: RequestInit = {}) {
		const response = await fetch(`${baseUrl}${path}`, {
			...init,
			headers: { accept: 'application/json', 'x-apikey': this.ensureApiKey(), ...init.headers }
		});

		if (!response.ok) throw new Error(`VirusTotal request failed (${response.status} ${response.statusText}).`);
		return (await response.json()) as T;
	}
}
