<script lang="ts" module>
	type PdfPage = {
		getViewport: (options: { scale: number }) => {
			width: number;
			height: number;
			convertToViewportPoint: (x: number, y: number) => [number, number];
			convertToPdfPoint: (x: number, y: number) => [number, number];
		};
		render: (options: { canvasContext: CanvasRenderingContext2D; viewport: unknown }) => {
			promise: Promise<unknown>;
			cancel: () => void;
		};
	};

	function resetCanvas(canvas: HTMLCanvasElement, width: number, height: number) {
		const context = canvas.getContext('2d');
		if (!context) return null;
		canvas.width = Math.max(1, Math.round(width));
		canvas.height = Math.max(1, Math.round(height));
		context.setTransform(1, 0, 0, 1, 0, 0);
		context.clearRect(0, 0, canvas.width, canvas.height);
		return context;
	}

	function loadImage(url: string) {
		return new Promise<HTMLImageElement>((resolve, reject) => {
			const image = new Image();
			image.onload = () => resolve(image);
			image.onerror = () => reject(new Error('Could not load the image preview.'));
			image.src = url;
		});
	}
</script>

<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { downloadName } from '$lib/ruled/buildPdf';
	import { openSample, openUserFile, saveFillable, type OpenedDocument } from '$lib/ruled/openFile';
	import { canvasViewport } from '$lib/ruled/pixels';
	import { emptyField, FIELD_TYPES, type Field, type FieldType } from '$lib/ruled/types';
	import { fieldToScreen, type ViewMapping } from '$lib/ruled/view';
	import '$lib/styles/ruled.css';

	type Phase = 'start' | 'working' | 'ready';

	let fileInput: HTMLInputElement | null = $state(null);
	let canvasEl: HTMLCanvasElement | null = $state(null);

	let doc = $state.raw<OpenedDocument | null>(null);
	let fields = $state.raw<Field[]>([]);
	let pageIndex = $state(0);
	let zoom = $state(1);
	let selectedId = $state<string | null>(null);
	let phase = $state<Phase>('start');
	let message = $state('Opening the file');
	let error = $state('');
	let banner = $state('');
	let pendingFile = $state.raw<File | null>(null);
	let mapping = $state.raw<ViewMapping | null>(null);
	let imageUrl: string | null = null;

	const page = $derived(doc?.pages[pageIndex] ?? null);
	const selected = $derived(fields.find((field) => field.id === selectedId) ?? null);
	const pageFields = $derived(fields.filter((field) => field.page === pageIndex));

	let paintTicket = 0;
	let pdfTask: Promise<{ getPage: (n: number) => Promise<PdfPage> }> | null = null;
	let pdfKey: Uint8Array | null = null;
	let activeRender: { cancel: () => void; promise: Promise<unknown> } | null = null;

	onMount(() => {
		return () => {
			activeRender?.cancel();
			if (imageUrl) URL.revokeObjectURL(imageUrl);
		};
	});

	onDestroy(() => {
		activeRender?.cancel();
	});

	$effect(() => {
		if (phase !== 'ready' || !doc || !page || !canvasEl) return;
		const canvas = canvasEl;
		const scale = zoom;
		const index = pageIndex;
		void paint(canvas, scale, index);
	});

	async function paint(canvas: HTMLCanvasElement, scale: number, index: number) {
		const ticket = ++paintTicket;
		activeRender?.cancel();
		const current = doc;
		const pageInfo = current?.pages[index];
		if (!current || !pageInfo) return;

		if (current.kind === 'image' && imageUrl) {
			const image = await loadImage(imageUrl);
			if (ticket !== paintTicket) return;
			const next = canvasViewport(
				pageInfo.width * scale,
				pageInfo.height * scale,
				pageInfo.width,
				pageInfo.height
			);
			const context = resetCanvas(canvas, next.width, next.height);
			if (!context) return;
			context.fillStyle = '#fffdf8';
			context.fillRect(0, 0, canvas.width, canvas.height);
			context.drawImage(image, 0, 0, canvas.width, canvas.height);
			mapping = next;
			return;
		}

		if (!current.pdfBytes) return;
		if (pdfKey !== current.pdfBytes || !pdfTask) {
			pdfKey = current.pdfBytes;
			const pdfjs = await import('pdfjs-dist');
			pdfjs.GlobalWorkerOptions.workerSrc = '/ruled/pdf.worker.min.mjs';
			pdfTask = pdfjs.getDocument({ data: current.pdfBytes.slice(), useSystemFonts: true })
				.promise as unknown as Promise<{ getPage: (n: number) => Promise<PdfPage> }>;
		}
		const pdf = await pdfTask;
		if (ticket !== paintTicket) return;
		const pdfPage = await pdf.getPage(index + 1);
		const viewport = pdfPage.getViewport({ scale });
		if (ticket !== paintTicket) return;
		const context = resetCanvas(canvas, viewport.width, viewport.height);
		if (!context) return;
		const rendered = pdfPage.render({ canvasContext: context, viewport });
		activeRender = rendered;
		try {
			await rendered.promise;
		} catch {
			return;
		} finally {
			if (activeRender === rendered) activeRender = null;
		}
		if (ticket !== paintTicket) return;
		mapping = viewport as unknown as ViewMapping;
	}

	function requestOpen(file: File) {
		if (doc && phase === 'ready') pendingFile = file;
		else void load(() => openUserFile(file, (status) => (message = status)));
	}

	async function load(opener: () => Promise<OpenedDocument>) {
		phase = 'working';
		error = '';
		banner = '';
		try {
			const opened = await opener();
			if (imageUrl) URL.revokeObjectURL(imageUrl);
			imageUrl = opened.image
				? URL.createObjectURL(new Blob([new Uint8Array(opened.image.bytes)], { type: opened.image.mime }))
				: null;
			doc = opened;
			fields = opened.fields;
			pageIndex = 0;
			zoom = 1;
			selectedId = opened.fields[0]?.id ?? null;
			phase = 'ready';
			banner = opened.warnings[0] ?? '';
		} catch (caught) {
			phase = doc ? 'ready' : 'start';
			error = caught instanceof Error ? caught.message : 'That file could not be opened.';
		}
	}

	async function download() {
		if (!doc) return;
		try {
			const bytes = await saveFillable({ ...doc, fields });
			const blob = new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
			const link = document.createElement('a');
			link.href = URL.createObjectURL(blob);
			link.download = downloadName(doc.fileName);
			link.click();
			URL.revokeObjectURL(link.href);
		} catch (caught) {
			error = caught instanceof Error ? caught.message : 'Could not build the fillable PDF.';
		}
	}

	function selectField(id: string) {
		selectedId = id;
		const field = fields.find((item) => item.id === id);
		if (field) pageIndex = field.page;
	}

	function updateSelected(patch: Partial<Field>) {
		if (!selected) return;
		fields = fields.map((field) => (field.id === selected.id ? { ...field, ...patch } : field));
	}

	function deleteSelected() {
		if (!selected) return;
		fields = fields.filter((field) => field.id !== selected.id);
		selectedId = fields[0]?.id ?? null;
	}

	function addTextField() {
		if (!page || !doc) return;
		const width = Math.min(160, page.width * 0.35);
		const height = 18;
		const field = emptyField({
			id: `f${Date.now()}`,
			page: pageIndex,
			type: 'text',
			name: `Text${fields.filter((item) => item.type === 'text').length + 1}`,
			x: page.width * 0.15,
			y: page.height * 0.5,
			width,
			height
		});
		fields = [...fields, field];
		selectedId = field.id;
	}

	function onStageClick(event: MouseEvent) {
		if (!mapping || !canvasEl) return;
		const bounds = canvasEl.getBoundingClientRect();
		const x = ((event.clientX - bounds.left) / bounds.width) * canvasEl.width;
		const y = ((event.clientY - bounds.top) / bounds.height) * canvasEl.height;
		const hit = [...pageFields].reverse().find((field) => {
			const screen = fieldToScreen(field, mapping!);
			return x >= screen.left && x <= screen.left + screen.width && y >= screen.top && y <= screen.top + screen.height;
		});
		selectedId = hit?.id ?? null;
	}

	function clampZoom(value: number) {
		return Math.min(2.5, Math.max(0.45, value));
	}
</script>

<div
	class="ruled-page"
	role="region"
	aria-label="Ruled form workbench. Drop a PDF or image to open it."
	ondragover={(event) => event.preventDefault()}
	ondrop={(event) => {
		event.preventDefault();
		const file = event.dataTransfer?.files?.[0];
		if (file) requestOpen(file);
	}}
>
	<div class="ruled-shell">
		{#if phase !== 'ready' || !doc || !page}
			<section class="ruled-start">
				<p class="eyebrow">Prepare a form</p>
				<h1 class="page-title">Ruled</h1>
				<p class="lede">
					Drop a PDF from Word, a photo, or a scan. Ruled finds the blanks, names them from nearby labels, and
					downloads a fillable PDF.
				</p>
				<div class="ruled-actions">
					<button class="primary-button" type="button" disabled={phase === 'working'} onclick={() => fileInput?.click()}>
						Open a file
					</button>
					<button
						class="secondary-button"
						type="button"
						disabled={phase === 'working'}
						onclick={() => void load(() => openSample((status) => (message = status)))}
					>
						Try the sample form
					</button>
				</div>
				{#if phase === 'working'}
					<p class="ruled-status">{message}</p>
				{/if}
				{#if error}
					<p class="ruled-error">{error}</p>
				{/if}
				<ul class="ruled-notes">
					<li>Word PDFs with lines and boxes are read from the page itself.</li>
					<li>Photos and scans are read as pictures. Clear printing works best.</li>
					<li>When a label cannot be read, the field is numbered Text1, Text2, Check Box1.</li>
				</ul>
			</section>
		{:else}
			{@const pageCount = doc.pages.length}
			<div class="ruled-toolbar">
				<div class="cluster">
					<strong>Ruled</strong>
					<span class="cluster-label">{fields.length} fields</span>
				</div>
				<div class="cluster">
					<button class="secondary-button" type="button" onclick={() => (pageIndex = Math.max(0, pageIndex - 1))} disabled={pageIndex === 0}>
						Previous
					</button>
					<span class="cluster-label">Page {pageIndex + 1} / {pageCount}</span>
					<button
						class="secondary-button"
						type="button"
						onclick={() => (pageIndex = Math.min(pageCount - 1, pageIndex + 1))}
						disabled={pageIndex >= pageCount - 1}
					>
						Next
					</button>
				</div>
				<div class="cluster">
					<button class="secondary-button" type="button" onclick={() => (zoom = clampZoom(zoom / 1.1))}>Smaller</button>
					<span class="cluster-label">{Math.round(zoom * 100)}%</span>
					<button class="secondary-button" type="button" onclick={() => (zoom = clampZoom(zoom * 1.1))}>Larger</button>
				</div>
				<div class="cluster">
					<button class="secondary-button" type="button" onclick={() => fileInput?.click()}>Open</button>
					<button class="secondary-button" type="button" onclick={addTextField}>Add text</button>
					<button class="primary-button" type="button" onclick={() => void download()}>Download PDF</button>
				</div>
			</div>

			{#if banner}
				<p class="ruled-banner">{banner}</p>
			{/if}
			{#if error}
				<p class="ruled-error">{error}</p>
			{/if}

			<div class="ruled-workspace">
				<div class="ruled-stage-wrap">
					<div class="ruled-stage">
						<canvas bind:this={canvasEl} onclick={onStageClick}></canvas>
						{#if mapping}
							{#each pageFields as field (field.id)}
								{@const screen = fieldToScreen(field, mapping)}
								<button
									type="button"
									class={[
										'ruled-field',
										field.type === 'text' || field.type === 'signature' || field.type === 'dropdown'
											? 'is-text'
											: '',
										field.id === selectedId ? 'is-selected' : ''
									]}
									style:left="{screen.left}px"
									style:top="{screen.top}px"
									style:width="{screen.width}px"
									style:height="{screen.height}px"
									aria-label={field.name}
									onclick={(event) => {
										event.stopPropagation();
										selectField(field.id);
									}}
								></button>
							{/each}
						{/if}
					</div>
				</div>

				<aside class="ruled-side">
					<h2>Fields</h2>
					<ul class="ruled-field-list">
						{#each fields as field (field.id)}
							<li>
								<button type="button" class={field.id === selectedId ? 'is-active' : ''} onclick={() => selectField(field.id)}>
									{field.name}
									<span class="meta">p{field.page + 1} · {field.type}</span>
								</button>
							</li>
						{/each}
					</ul>

					{#if selected}
						<div class="ruled-editor">
							<label>
								Name
								<input
									value={selected.name}
									oninput={(event) => updateSelected({ name: (event.currentTarget as HTMLInputElement).value })}
								/>
							</label>
							<label>
								Type
								<select
									value={selected.type}
									onchange={(event) =>
										updateSelected({ type: (event.currentTarget as HTMLSelectElement).value as FieldType })}
								>
									{#each FIELD_TYPES as type (type)}
										<option value={type}>{type}</option>
									{/each}
								</select>
							</label>
							<div class="editor-actions">
								<button class="secondary-button" type="button" onclick={deleteSelected}>Delete</button>
							</div>
						</div>
					{/if}
				</aside>
			</div>
		{/if}
	</div>

	<input
		bind:this={fileInput}
		class="ruled-sr-only"
		type="file"
		accept="application/pdf,image/png,image/jpeg,image/webp,image/bmp,.pdf,.png,.jpg,.jpeg,.webp,.bmp"
		onchange={(event) => {
			const input = event.currentTarget as HTMLInputElement;
			const file = input.files?.[0];
			input.value = '';
			if (file) requestOpen(file);
		}}
	/>

	{#if pendingFile}
		<div class="ruled-dialog-backdrop">
			<div class="ruled-dialog" role="dialog" aria-modal="true" aria-labelledby="ruled-replace-title">
				<h2 id="ruled-replace-title">Open another file?</h2>
				<p>The form on screen will be replaced. Download it first if you want to keep the fields.</p>
				<div class="ruled-dialog-actions">
					<button class="secondary-button" type="button" onclick={() => (pendingFile = null)}>Keep this form</button>
					<button
						class="primary-button"
						type="button"
						onclick={() => {
							const file = pendingFile;
							pendingFile = null;
							if (file) void load(() => openUserFile(file, (status) => (message = status)));
						}}
					>
						Open the new file
					</button>
				</div>
			</div>
		</div>
	{/if}
</div>
