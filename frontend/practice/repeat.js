// "Añadir Posición" and "Añadir Educación" add an empty block each, as Breezy HR's forms do.
const form = document.getElementById('form');
form.addEventListener('submit', (event) => {
  event.preventDefault();
  document.body.dataset.sent = 'yes';
});

function block(list, repeat, variable, fields) {
  const item = document.createElement('li');
  item.className = 'experience';
  item.setAttribute('ng-repeat', `${variable} in ${list}`);
  for (const [model, tag, type, placeholder, label] of fields) {
    if (label)
      item.append(Object.assign(document.createElement('span'), { className: 'date-label', textContent: label }));
    const field = document.createElement(tag);
    if (type) field.type = type;
    field.placeholder = placeholder;
    field.setAttribute('ng-model', `${variable}.${model}`);
    item.append(field, Object.assign(document.createElement('div'), { className: 'form-divider' }));
  }
  const remove = Object.assign(document.createElement('a'), { href: '#', textContent: 'Eliminar' });
  remove.onclick = (event) => {
    event.preventDefault();
    item.remove();
  };
  item.append(remove);
  repeat.append(item);
}

// The date boxes say "Empresa" as their placeholder, as Breezy's do: the label is the text before them.
document.getElementById('addJob').onclick = (event) => {
  event.preventDefault();
  block('candidate.work_history', document.getElementById('jobs'), 'candidatePosition', [
    ['company_name', 'input', 'text', 'Empresa'],
    ['title', 'input', 'text', 'Título'],
    ['summary', 'textarea', '', 'Resumen'],
    ['date_start', 'input', 'date', 'Empresa', 'Fecha de inicio'],
    ['date_end', 'input', 'date', 'Empresa', 'Fecha de finalización'],
  ]);
};
document.getElementById('addSchool').onclick = (event) => {
  event.preventDefault();
  block('candidate.education', document.getElementById('schools'), 'candidateSchool', [
    ['school_name', 'input', 'text', 'escuela'],
    ['field_of_study', 'input', 'text', 'Área de Estudio'],
    ['summary', 'textarea', '', 'Resumen'],
    ['date_start', 'input', 'date', 'Empresa', 'Fecha de inicio'],
    ['date_end', 'input', 'date', 'Empresa', 'Fecha de finalización'],
  ]);
};
