// Practice forms never leave the page.
for (const form of document.forms) {
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    document.body.dataset.sent = 'yes';
    const note = document.querySelector('.note');
    note.textContent = 'Submitted (practice only, nothing was sent).';
    note.scrollIntoView();
  });
}
