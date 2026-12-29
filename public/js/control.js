// Show stored times in the viewer's own time zone.
document.querySelectorAll('time[data-time]').forEach((node) => {
	node.textContent = new Date(Number(node.dataset.time)).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' });
});

// Send date and time inputs as epoch milliseconds, so the server's time zone doesn't matter.
document.addEventListener('formdata', (event) => {
	event.target.querySelectorAll('input[type="datetime-local"]').forEach((input) => {
		event.formData.set(input.name, new Date(input.value).getTime());
	});
});

const qrUrl = document.querySelector('input[name="url"][type="url"]');
if (qrUrl && !qrUrl.value) {
	qrUrl.value = `${window.location.origin}/join`;
}

// Drag rows in the slide list to reorder the rotation.
let dragged = null;
document.querySelectorAll('tr[draggable]').forEach((row) => {
	row.addEventListener('dragstart', () => { dragged = row; });
	row.addEventListener('dragover', (event) => event.preventDefault());
	row.addEventListener('drop', async (event) => {
		event.preventDefault();
		if (!dragged || dragged === row) return;

		const after = dragged.rowIndex < row.rowIndex;
		row[after ? 'after' : 'before'](dragged);
		const ids = [...row.parentNode.querySelectorAll('tr[draggable]')].map((item) => item.dataset.id);
		const response = await fetch('/slides/order', { method: 'POST', body: new URLSearchParams({ ids: ids.join(',') }) });
		if (!response.ok) window.location.reload();
	});
});
