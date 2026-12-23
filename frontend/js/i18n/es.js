// Spanish: neutral Latin American, informal "tú" (no voseo, no "usted"), short and plain like the English.
// The key is the English sentence in the code; a pair is [one, several] for tn(). Keep every {placeholder}.
// Words used on every screen:
//   job: empleo · posting: aviso · match: coincidencia · target (job): (empleo) objetivo · search: búsqueda
//   job board: portal (de empleo) · To review: Revisar · Shortlist: Elegidos · Interested: Interesa
//   apply / application / Applied: postularse / postulación / Postulado · skip: descartar · archive: archivar
//   rate / rating (the AI's): calificar / calificación · score: puntaje · CV: CV · cover letter: carta de presentación
//   AI model: modelo de IA · everyday / writing model: modelo de uso diario / de redacción · API key: clave de API
//   Settings: Configuración · Setup: Primeros pasos · Launch pad: Accesos rápidos · digest: resumen
export const es = {
  // Menu, shared pieces, search status, Setup
  Matches: 'Coincidencias',
  Search: 'Búsqueda',
  'Matches##bottom bar': 'Empleos',
  'Target jobs##bottom bar': 'Objetivos',
  'Target jobs': 'Empleos objetivo',
  Stats: 'Estadísticas',
  'Launch pad': 'Accesos rápidos',
  'Your CV': 'Tu CV',
  'Form answers': 'Respuestas de formularios',
  Settings: 'Configuración',
  Setup: 'Primeros pasos',
  'Find jobs': 'Buscar empleos',
  'Set up': 'Preparar',
  Main: 'Principal',
  'Skip to content': 'Ir al contenido',
  'Search finished. {result}': 'Búsqueda terminada. {result}',
  'See matches': 'Ver coincidencias',
  '{finished} Next: {step}.': '{finished} Sigue: {step}.',
  '{updated} Press Restart in its window to finish.': '{updated} Presiona Restart en su ventana para terminar.',
  'The app was updated.': 'La app se actualizó.',
  'Backend offline': 'Servidor apagado',
  'Setup: {done} of {total} done': 'Primeros pasos: {done} de {total}',
  'Backend not reachable': 'No se puede conectar con el servidor',
  'Can\'t reach the backend at {address}. Start it with "npm start" in the backend folder.':
    'No se puede conectar con el servidor en {address}. Inícialo con "npm start" en la carpeta backend.',
  'Date unknown': 'Fecha desconocida',
  'today {time}': 'hoy {time}',
  'yesterday {time}': 'ayer {time}',
  'Searching: {done} of {total} job boards done': 'Buscando: {done} de {total} portales listos',
  'Searching the job boards': 'Buscando en los portales de empleo',
  'Rating jobs: {done} of {total} targets done': 'Calificando empleos: {done} de {total} objetivos listos',
  'The search failed.': 'La búsqueda falló.',
  'Your saved jobs were scored again. None needed a new AI rating.':
    'Tus empleos guardados se puntuaron de nuevo. Ninguno necesitó una nueva calificación de la IA.',
  '{n} saved jobs were rated.': ['Se calificó {n} empleo guardado.', 'Se calificaron {n} empleos guardados.'],
  '{n} new jobs.': ['{n} empleo nuevo.', '{n} empleos nuevos.'],
  '{n} job boards had problems.': ['{n} portal tuvo problemas.', '{n} portales tuvieron problemas.'],
  'Search running': 'Búsqueda en curso',
  'Last search: {when}': 'Última búsqueda: {when}',
  'It failed': 'Falló',
  'Choose a country': 'Elige un país',
  Continue: 'Continuar',
  'Connect an AI model': 'Conecta un modelo de IA',
  'Connect a model': 'Conectar un modelo',
  'Your AI model is connected.': 'Tu modelo de IA está conectado.',
  'Build your profile': 'Arma tu perfil',
  'Drop in an old CV, a link or a few notes. The AI turns them into your profile and asks about what is missing. Nothing you add is kept except the profile you save.':
    'Agrega un CV viejo, un enlace o algunas notas. La IA los convierte en tu perfil y pregunta por lo que falta. De lo que agregas no se guarda nada, salvo el perfil que guardes.',
  'Build my profile': 'Armar mi perfil',
  'Your profile is saved.': 'Tu perfil está guardado.',
  'Say what jobs you want': 'Di qué empleos buscas',
  'Describe a role in your own words and where you can work. The app turns it into search words and rules, and you can have several.':
    'Describe un puesto con tus palabras y dónde puedes trabajar. La app lo convierte en palabras de búsqueda y reglas, y puedes tener varios.',
  'Add a target job': 'Agregar un empleo objetivo',
  'Your first target job is saved.': 'Tu primer empleo objetivo está guardado.',
  'Run your first search': 'Haz tu primera búsqueda',
  'The app reads the job boards, keeps what fits your targets and ranks it. The first search takes a while; you can leave it running.':
    'La app lee los portales de empleo, se queda con lo que encaja con tus objetivos y lo ordena. La primera búsqueda tarda un rato; puedes dejarla corriendo.',
  'Go to Search': 'Ir a Búsqueda',
  'Welcome to Job matches': 'Te damos la bienvenida a Job matches',
  'You are set up': 'Ya está todo listo',
  'Almost there': 'Ya casi',
  'It searches the job boards for you every day, keeps the jobs that fit what you want, ranks them against your CV, and helps you write each application. Everything stays on this computer.':
    'Busca por ti en los portales de empleo todos los días, se queda con los empleos que encajan con lo que quieres, los ordena según tu CV y te ayuda a escribir cada postulación. Todo queda en esta computadora.',
  'Everything is in place. Run a search to see your first matches.':
    'Todo está en su lugar. Haz una búsqueda para ver tus primeras coincidencias.',
  'Each step is done once. After that, finding new jobs takes one click.':
    'Cada paso se hace una sola vez. Después, encontrar empleos nuevos es un clic.',
  'Setup steps done': 'Pasos completados',
  'All set. One thing left: your first search.': 'Todo listo. Falta una cosa: tu primera búsqueda.',
  '{done} of {total} done': '{done} de {total} listos',
  'After the step before': 'Después del paso anterior',
  Change: 'Cambiar',
  'Stuck? The {manual} explains every page.': '¿Te trabaste? El {manual} explica cada página.',
  manual: 'manual',

  // Matches, adding a job, applications
  Remote: 'Remoto',
  Hybrid: 'Híbrido',
  'On-site': 'Presencial',
  'New##job': 'Nuevo',
  Interested: 'Interesa',
  Applied: 'Postulado',
  Skipped: 'Descartado',
  Archived: 'Archivado',
  Resume: 'CV',
  'Cover letter': 'Carta de presentación',
  'Resume sent': 'CV enviado',
  'Cover letter sent': 'Carta enviada',
  'Download resume PDF': 'Descargar el CV en PDF',
  'Download cover letter PDF': 'Descargar la carta en PDF',
  'To review': 'Revisar',
  Shortlist: 'Elegidos',
  'Moved to To review': 'Movido a Revisar',
  'Moved to Shortlist': 'Movido a Elegidos',
  'Moved to Applied': 'Movido a Postulado',
  'Moved to Skipped': 'Movido a Descartado',
  'Check who can apply': 'Revisa quién puede postularse',
  'Remote, but the posting does not say whether people in your region can apply':
    'Remoto, pero el aviso no dice si pueden postularse personas de tu región',
  'May require living there': 'Puede exigir vivir allí',
  'Remote, but limited to a region you do not live in': 'Remoto, pero limitado a una región donde no vives',
  'Requires moving': 'Requiere mudarse',
  'An office job abroad, kept because it scores high':
    'Un empleo de oficina en el exterior, conservado por su puntaje alto',
  'Nothing new to review': 'Nada nuevo por revisar',
  'Run a search to find and rank more jobs.': 'Haz una búsqueda para encontrar y ordenar más empleos.',
  'Your shortlist is empty': 'Aún no elegiste ninguno',
  'Mark a job as Interested to keep it here while you prepare the application.':
    'Marca un empleo como Interesa para tenerlo aquí mientras preparas la postulación.',
  'No applications yet': 'Aún no hay postulaciones',
  'Mark a job as Applied and it shows here, with how long you have been waiting.':
    'Marca un empleo como Postulado y aparece aquí, con el tiempo que llevas esperando.',
  'Nothing skipped': 'Nada descartado',
  'Jobs you skip are kept here.': 'Los empleos que descartas quedan aquí.',
  'Nothing archived': 'Nada archivado',
  'Old postings move here by themselves.': 'Los avisos viejos pasan aquí solos.',
  'Applied today': 'Postulado hoy',
  'Waiting {n} days': ['Esperando hace {n} día', 'Esperando hace {n} días'],
  'By email to {email}': 'Por correo a {email}',
  "On the company's site ({system})": 'En el sitio de la empresa ({system})',
  "On the company's site": 'En el sitio de la empresa',
  'On the job board': 'En el portal de empleo',
  Target: 'Objetivo',
  'All targets': 'Todos los objetivos',
  'More lists': 'Más listas',
  Lists: 'Listas',
  'Latest applied first': 'Postulados recientes',
  Order: 'Orden',
  'Best match first': 'Mejores primero',
  'Newest first': 'Más recientes primero',
  'Pay in USD/EUR first': 'Pago USD/EUR primero',
  'Remote first': 'Remotos primero',
  'Search title, company, place or text': 'Busca por título, empresa, lugar o texto',
  'Search your matches': 'Buscar en tus coincidencias',
  'Show more': 'Mostrar más',
  'Job details': 'Detalles del empleo',
  'Keys: ↓ or J next, ↑ or K previous, I interested, S skip, / search':
    'Teclas: ↓/J siguiente, ↑/K anterior, I interesa, S descartar, / buscar',
  'Previous job in the list (K)': 'Empleo anterior de la lista (K)',
  Previous: 'Anterior',
  'Next job in the list (J)': 'Empleo siguiente de la lista (J)',
  Next: 'Siguiente',
  'Back to list': 'Volver a la lista',
  '{at} of {total}': '{at} de {total}',
  '{at} of {total}+': '{at} de {total}+',
  'More##lists': 'Más',
  More: 'Más',
  'Nothing found for "{words}"': 'No se encontró nada para "{words}"',
  'Only the list and the target chosen above are searched.': 'Solo se busca en la lista y el objetivo elegidos arriba.',
  'Clear the search': 'Borrar la búsqueda',
  'Go to search': 'Ir a Búsqueda',
  'Found since your last visit': 'Encontrado desde tu última visita',
  'Just in': 'Recién llegado',
  'Applied on {date}': 'Postulado el {date}',
  'Fit score out of 100': 'Puntaje de ajuste sobre 100',
  'Apply by email': 'Postulación por correo',
  'Company form': 'Formulario de la empresa',
  'Date not listed': 'Sin fecha',
  Undo: 'Deshacer',
  'What to write': 'Qué escribir',
  'Resume and cover letter': 'CV y carta de presentación',
  'Resume only': 'Solo el CV',
  'Cover letter only': 'Solo la carta de presentación',
  'Model to write with': 'Modelo para escribir',
  '{model} (writing model)': '{model} (modelo de redacción)',
  'Shortcut: {key}': 'Atajo: {key}',
  'Good match': 'Buena coincidencia',
  'Poor match': 'Mala coincidencia',
  'Notes for yourself': 'Notas para ti',
  Notes: 'Notas',
  Saved: 'Guardado',
  'Not recorded': 'Sin registrar',
  'Draft of {date}': 'Borrador del {date}',
  'I applied': 'Ya me postulé',
  'Applied on': 'Postulado el',
  'Back in your matches': 'De vuelta en tus coincidencias',
  'Prompt copied. Paste it into your AI of choice': 'Prompt copiado. Pégalo en la IA que prefieras',
  'Copying was blocked. Select all and copy it by hand, or download it.':
    'No se pudo copiar. Selecciona todo y cópialo a mano, o descárgalo.',
  'Download as text': 'Descargar como texto',
  'Writing...': 'Escribiendo...',
  'Done. Your documents are ready to download': 'Listo. Tus documentos ya se pueden descargar',
  'Done. Your documents are ready to download, and the job is marked Interested':
    'Listo. Tus documentos ya se pueden descargar y el empleo quedó marcado como Interesa',
  'Write with API': 'Escribir con la API',
  'Making the PDF...': 'Creando el PDF...',
  'PDF downloaded': 'PDF descargado',
  Copied: 'Copiado',
  Copy: 'Copiar',
  'Download PDF': 'Descargar PDF',
  'Write your CV and cover letter': 'Escribe tu CV y tu carta de presentación',
  'Add a model in settings to use this': 'Agrega un modelo en Configuración para usar esto',
  'Write again': 'Escribir de nuevo',
  'To write them here, add a model in settings.': 'Para escribirlos aquí, agrega un modelo en Configuración.',
  'Other ways': 'Otras formas',
  'Copy a prompt with your full CV and this job, and paste it into any AI site.':
    'Copia un prompt con tu CV completo y este empleo, y pégalo en cualquier sitio de IA.',
  'Copy prompt': 'Copiar prompt',
  'Ask for a PDF/DOCX file': 'Pedir un archivo PDF/DOCX',
  'Download them and read them': 'Descárgalos y léelos',
  'Nothing written for this job yet.': 'Aún no hay nada escrito para este empleo.',
  'Send your application': 'Envía tu postulación',
  'The posting does not say how to apply.': 'El aviso no dice cómo postularse.',
  'Open the form': 'Abrir el formulario',
  'Open the posting': 'Abrir el aviso',
  'Keep track of it': 'Haz el seguimiento',
  'Mark it as applied': 'Márcalo como postulado',
  'No description was listed.': 'El aviso no tenía descripción.',
  'Show all of it': 'Mostrar todo',
  'Show less': 'Mostrar menos',
  'Posted {date}': 'Publicado el {date}',
  'Added by you': 'Agregado por ti',
  'Found on {source}': 'Encontrado en {source}',
  'Your decision': 'Tu decisión',
  'Company and location not listed': 'Sin empresa ni ubicación',
  'This job is archived.': 'Este empleo está archivado.',
  'Restore it': 'Restaurarlo',
  'Open the original posting': 'Abrir el aviso original',
  'Also posted on: ': 'También publicado en: ',
  'Why it ranks here': 'Por qué está en este lugar',
  'Not rated by the AI model yet. Ranked by keywords and title only.':
    'El modelo de IA aún no lo calificó. Ordenado solo por palabras clave y título.',
  'Keyword score {score}. Matched target: {target}.': 'Puntaje por palabras clave: {score}. Objetivo: {target}.',
  'Keyword score {score}, AI fit {fit} (rated by {model}). Matched target: {target}.':
    'Puntaje por palabras clave: {score}; ajuste según la IA: {fit} (calificado por {model}). Objetivo: {target}.',
  'Keyword score {score}, AI fit {fit}. Matched target: {target}.':
    'Puntaje por palabras clave: {score}; ajuste según la IA: {fit}. Objetivo: {target}.',
  'Job description': 'Descripción del empleo',
  'Apply##to a job': 'Postularse',
  'Your notes': 'Tus notas',
  'Was the app right to show you this job?': '¿Hizo bien la app en mostrarte este empleo?',
  Rating: 'Calificación',
  'Not stated': 'No indicado',
  'you applied on {date}': 'te postulaste el {date}',
  'you applied': 'te postulaste',
  'you skipped it': 'lo descartaste',
  'marked as interested': 'marcado como Interesa',
  'it was archived': 'fue archivado',
  'https://... (one link per line)': 'https://... (un enlace por línea)',
  'Links to job postings': 'Enlaces a avisos de empleo',
  'Read##button': 'Leer',
  'Add a job from a link': 'Agregar empleo por enlace',
  'Paste the link to a job posting': 'Pega el enlace de un aviso de empleo',
  'You check the details before anything is saved. A browser window may open for a moment while the page is read.':
    'Revisas los datos antes de que se guarde algo. Puede abrirse una ventana del navegador por un momento mientras se lee la página.',
  'Paste a link first': 'Primero pega un enlace',
  'Waiting...': 'En espera...',
  Close: 'Cerrar',
  'Open it': 'Abrirlo',
  'Reading the page. This can take up to a minute...': 'Leyendo la página. Puede tardar hasta un minuto...',
  'Try again': 'Reintentar',
  'now marked as interested': 'ahora marcado como Interesa',
  'Already in your list: {job} ({done}).': 'Ya está en tu lista: {job} ({done}).',
  'Already in your list: {job}.': 'Ya está en tu lista: {job}.',
  'Text of the job page': 'Texto de la página del empleo',
  'Open the page': 'Abrir la página',
  'Paste the text of the page first': 'Primero pega el texto de la página',
  'Read this text': 'Leer este texto',
  'Fill in by hand': 'Completar a mano',
  'Save and rate': 'Guardar y calificar',
  'The job needs a title': 'El empleo necesita un título',
  'Saving and rating...': 'Guardando y calificando...',
  'That job was already in your list': 'Ese empleo ya estaba en tu lista',
  'Added to your matches.': 'Agregado a tus coincidencias.',
  'Added to your matches. Score: {score}': 'Agregado a tus coincidencias. Puntaje: {score}',
  'This looks like a job already in your list: {job} ({done}). It may be the same one, posted again.':
    'Se parece a un empleo que ya está en tu lista: {job} ({done}). Puede ser el mismo, publicado de nuevo.',
  'This looks like a job already in your list: {job}. It may be the same one, posted again.':
    'Se parece a un empleo que ya está en tu lista: {job}. Puede ser el mismo, publicado de nuevo.',
  'Job title': 'Título del empleo',
  Company: 'Empresa',
  Place: 'Lugar',
  'How you would work': 'Modalidad de trabajo',
  'Posted on': 'Publicado el',
  Discard: 'Descartar',
  'Waiting for a reply': 'Esperando respuesta',
  'They replied': 'Respondieron',
  Interview: 'Entrevista',
  Offer: 'Oferta',
  Rejected: 'Rechazado',
  Stage: 'Etapa',

  // Search and Launch pad
  Waiting: 'En espera',
  Searching: 'Buscando',
  Done: 'Listo',
  Failed: 'Falló',
  'Search for new jobs': 'Buscar empleos nuevos',
  'Rate saved jobs': 'Calificar empleos guardados',
  'Replace the ratings': 'Reemplazar las calificaciones',
  'the current model': 'el modelo actual',
  'All active targets': 'Todos los objetivos activos',
  'Rate the best jobs of this target again with {model}? This uses your AI provider and can take a few minutes. Existing ratings are replaced.':
    '¿Calificar de nuevo los mejores empleos de este objetivo con {model}? Esto usa tu proveedor de IA y puede tardar unos minutos. Las calificaciones actuales se reemplazan.',
  'Rate the best jobs of every active target again with {model}? This uses your AI provider and can take a few minutes. Existing ratings are replaced.':
    '¿Calificar de nuevo los mejores empleos de todos los objetivos activos con {model}? Esto usa tu proveedor de IA y puede tardar unos minutos. Las calificaciones actuales se reemplazan.',
  'Search in progress': 'Búsqueda en curso',
  'Search finished': 'Búsqueda terminada',
  'Search failed': 'La búsqueda falló',
  'boards answered': 'portales respondieron',
  'jobs they returned': 'empleos devueltos',
  'fit your targets': 'encajan con tus objetivos',
  'new to you': 'nuevos para ti',
  'No AI model is set, so jobs are ranked by keywords only.':
    'No hay un modelo de IA configurado, así que los empleos se ordenan solo por palabras clave.',
  '{n} problems': ['{n} problema', '{n} problemas'],
  'Recent searches': 'Búsquedas recientes',
  'Rated saved jobs': 'Calificó empleos guardados',
  'Searched job boards': 'Buscó en los portales',
  'Shown above': 'Se muestra arriba',
  Show: 'Mostrar',
  'Search##noun': 'Búsqueda',
  'Looks for jobs on the boards you chose in settings, drops the ones that do not fit where you can work, and ranks the rest. A search can take a few minutes.':
    'Busca empleos en los portales que elegiste en la configuración, descarta los que no encajan con dónde puedes trabajar y ordena el resto. Una búsqueda puede tardar unos minutos.',
  'No everyday model is set, so jobs are ranked by keywords only. {link}.':
    'No hay un modelo de uso diario configurado, así que los empleos se ordenan solo por palabras clave. {link}.',
  'Add one in settings': 'Agrega uno en la configuración',
  'More options': 'Más opciones',
  'Scores the jobs you already have and rates the ones with no AI rating yet. It does not visit the job boards, so it takes a minute or two.':
    'Puntúa los empleos que ya tienes y califica los que aún no tienen calificación de IA. No visita los portales de empleo, así que tarda uno o dos minutos.',
  'Throws away the AI ratings of your best jobs and asks {model} for new ones. Use it after changing your model or your CV.':
    'Descarta las calificaciones de IA de tus mejores empleos y le pide otras nuevas a {model}. Úsalo después de cambiar tu modelo o tu CV.',
  '{boards} are read through a browser window that opens while searching. Leave it alone until the search finishes. You can choose which screen it opens on in settings.':
    [
      '{boards} se lee en una ventana del navegador que se abre durante la búsqueda. No la toques hasta que la búsqueda termine. Puedes elegir en qué pantalla se abre en la configuración.',
      '{boards} se leen en una ventana del navegador que se abre durante la búsqueda. No la toques hasta que la búsqueda termine. Puedes elegir en qué pantalla se abre en la configuración.',
    ],
  'Nothing found': 'Sin resultados',
  'Blocked by the site': 'Bloqueado por el sitio',
  'Not available': 'No disponible',
  'Reading now': 'Leyendo ahora',
  'Waiting for the browser window': 'Esperando la ventana del navegador',
  'Not read': 'No se leyó',
  Now: 'Ahora',
  'Not started': 'Sin empezar',
  'Stopped here': 'Se detuvo aquí',
  '{n} requests': ['{n} solicitud', '{n} solicitudes'],
  '{n} jobs': ['{n} empleo', '{n} empleos'],
  'Not reached': 'No se llegó',
  'Rating now': 'Calificando ahora',
  'Sorting and saving': 'Ordenando y guardando',
  Scoring: 'Puntuando',
  '{done} of {total}': '{done} de {total}',
  'Left out: {title} by title, {place} by place.': 'Excluidos: {title} por el título, {place} por el lugar.',
  'Left out: {count} by title.': 'Excluidos: {count} por el título.',
  'Left out: {count} by place.': 'Excluidos: {count} por el lugar.',
  'Found##jobs': 'Encontrados',
  'Everything the job boards returned': 'Todo lo que devolvieron los portales de empleo',
  'Fit##jobs that fit': 'Encajan',
  'Jobs with a title and place this target wants': 'Empleos con un título y un lugar que este objetivo busca',
  'New##jobs': 'Nuevos',
  'Saved for the first time': 'Guardados por primera vez',
  'Seen before': 'Ya vistos',
  'Found again, already saved': 'Encontrados de nuevo, ya guardados',
  'Scored##jobs': 'Puntuados',
  'Saved jobs scored by keywords': 'Empleos guardados puntuados por palabras clave',
  'Rated##jobs': 'Calificados',
  'Jobs rated by the AI model in this search': 'Empleos calificados por el modelo de IA en esta búsqueda',
  '{n} jobs could not be rated.': ['{n} empleo no se pudo calificar.', '{n} empleos no se pudieron calificar.'],
  'Started {when}, running for {time}.': 'Empezó {when}, lleva {time}.',
  'Started {when}.': 'Empezó {when}.',
  'Started {when}, stopped after {time}.': 'Empezó {when}, se detuvo a los {time}.',
  'Started {when}, took {time}.': 'Empezó {when}, tardó {time}.',
  'Reading the job boards': 'Leyendo los portales de empleo',
  '{done} of {total} done, {n} jobs so far': [
    '{done} de {total} listos, {n} empleo hasta ahora',
    '{done} de {total} listos, {n} empleos hasta ahora',
  ],
  '{done} of {total} done, {n} jobs': ['{done} de {total} listos, {n} empleo', '{done} de {total} listos, {n} empleos'],
  'Keeping what fits each target and rating it': 'Guardando lo que encaja con cada objetivo y calificándolo',
  'Scoring and rating your saved jobs': 'Puntuando y calificando tus empleos guardados',
  '{done} of {n} targets done': ['{done} de {n} objetivo listo', '{done} de {n} objetivos listos'],
  'Finish##last stage': 'Fin',
  Finished: 'Terminada',
  'The search failed': 'La búsqueda falló',
  'Searches for your own browsing, newest jobs first. With the Job matches extension installed, every results page you open is read and saved, and jobs you have already seen are marked. Alt+Shift+N opens the next search, Alt+Shift+A starts auto-advance on the page (any key or click pauses it).':
    'Búsquedas para tu propia navegación, con los empleos más nuevos primero. Con la extensión de Job matches instalada, cada página de resultados que abres se lee y se guarda, y los empleos que ya viste quedan marcados. Alt+Shift+N abre la siguiente búsqueda, Alt+Shift+A inicia el avance automático en la página (cualquier tecla o clic lo pausa).',
  '{done} of {total} opened today {clear}': '{done} de {total} abiertos hoy {clear}',
  Clear: 'Borrar',

  // Target jobs and Stats
  'Remote or in an office': 'Remoto o en oficina',
  'Remote only': 'Solo remoto',
  'In an office only': 'Solo en oficina',
  Name: 'Nombre',
  'Job titles to keep': 'Títulos de empleo a conservar',
  'Useful keywords': 'Palabras clave útiles',
  'Skip titles containing': 'Descartar títulos que contengan',
  'Search words': 'Palabras de búsqueda',
  'Spanish search words': 'Palabras de búsqueda en español',
  'This target is in your searches.': 'Este objetivo está en tus búsquedas.',
  'This target is paused: searches leave it out until you press Resume.':
    'Este objetivo está en pausa: las búsquedas lo dejan afuera hasta que presiones Reanudar.',
  'The chosen target job': 'El empleo objetivo elegido',
  'Save target': 'Guardar objetivo',
  'Not saved': 'Sin guardar',
  'Leave this target without saving your changes?': '¿Salir de este objetivo sin guardar tus cambios?',
  '"{name}" is back in your searches': '"{name}" volvió a tus búsquedas',
  '"{name}" paused': '"{name}" en pausa',
  'No jobs found yet': 'Aún no se encontraron empleos',
  '{n} to review': '{n} nuevos',
  '{n} shortlisted': '{n} elegidos',
  '{n} applied': '{n} postulados',
  'Leave it out of searches. Its jobs and settings are kept.':
    'Déjalo fuera de las búsquedas. Sus empleos y ajustes se conservan.',
  'Include it in searches again': 'Volver a incluirlo en las búsquedas',
  Pause: 'Pausar',
  'No target jobs yet. Describe the first one and save it.':
    'Aún no hay empleos objetivo. Describe el primero y guárdalo.',
  'Every target is paused, so searches have nothing to look for.':
    'Todos los objetivos están en pausa, así que las búsquedas no tienen nada que buscar.',
  'Paused ({n})': 'En pausa ({n})',
  'Delete "{name}"? Jobs already found are kept but lose their ranking for this target.':
    '¿Eliminar "{name}"? Los empleos ya encontrados se conservan, pero pierden su posición para este objetivo.',
  'Target deleted': 'Objetivo eliminado',
  'For example: Frontend or full-stack developer, React and TypeScript, mid-level or senior.':
    'Por ejemplo: desarrollador frontend o full stack, React y TypeScript, semi senior o senior.',
  'Name this target job': 'Ponle un nombre a este empleo objetivo',
  'Suggest search settings': 'Sugerir ajustes de búsqueda',
  'Suggestions filled in. Review them, then save': 'Sugerencias cargadas. Revísalas y luego guarda',
  'Paste the answer here': 'Pega la respuesta aquí',
  'The answer of the other AI': 'La respuesta de la otra IA',
  'Copy the prompt': 'Copiar el prompt',
  'Use this answer': 'Usar esta respuesta',
  'Prompt copied. Paste it into your AI chat': 'Prompt copiado. Pégalo en tu chat de IA',
  'Copying was blocked. Select all and copy it by hand.':
    'El navegador no dejó copiar. Selecciona todo y cópialo a mano.',
  'Thinking...': 'Pensando...',
  'For example: also search for project lead roles, or drop everything about sales.':
    'Por ejemplo: busca también puestos de líder de proyecto, o quita todo lo de ventas.',
  'Suggest changes': 'Sugerir cambios',
  'Add Spanish terms': 'Agregar términos en español',
  '{field}: "{from}" to "{to}"': '{field}: de "{from}" a "{to}"',
  '{field}: added {added}; removed {removed}': '{field}: se agregó {added}; se quitó {removed}',
  '{field}: added {added}': '{field}: se agregó {added}',
  '{field}: removed {removed}': '{field}: se quitó {removed}',
  'Suggested changes, not saved yet': 'Cambios sugeridos, aún sin guardar',
  'The AI did not suggest any changes.': 'La IA no sugirió ningún cambio.',
  'Target saved': 'Objetivo guardado',
  '{n} of {most}': '{n} de {most}',
  'Let a model write the lists for you. It never changes where you can work, and nothing is saved until you press Save target.':
    'Deja que un modelo escriba las listas por ti. Nunca cambia dónde puedes trabajar, y nada se guarda hasta que presiones Guardar objetivo.',
  'The first two need an everyday model. {link}. Another AI works without one.':
    'Las dos primeras necesitan un modelo de uso diario. {link}. Otra IA funciona sin uno.',
  'Start from a description': 'Empezar con una descripción',
  'The job you want, in your words': 'El empleo que quieres, con tus palabras',
  'Fills in the name, job titles, search words and keywords.':
    'Completa el nombre, los títulos de empleo, las palabras de búsqueda y las palabras clave.',
  'Ask for a change': 'Pedir un cambio',
  'What should change?': '¿Qué debería cambiar?',
  'Changes job titles, keywords and search words. You see what changed and can undo it.':
    'Cambia títulos de empleo, palabras clave y palabras de búsqueda. Ves qué cambió y puedes deshacerlo.',
  'Use another AI': 'Usar otra IA',
  'The prompt holds your description, your CV without name or contact details, and the rules for the answer. Paste it into any AI chat and bring the answer back.':
    'El prompt lleva tu descripción, tu CV sin nombre ni datos de contacto, y las reglas para la respuesta. Pégalo en cualquier chat de IA y trae la respuesta.',
  'Fills in the name and the lists. You review them before saving.':
    'Completa el nombre y las listas. Las revisas antes de guardar.',
  'One item per line. The boards are asked for the search words; a job that comes back is kept when its title holds one of your job titles.':
    'Un elemento por línea. A los portales se les piden las palabras de búsqueda; un empleo que vuelve se conserva cuando su título contiene uno de tus títulos de empleo.',
  'Jobs to keep': 'Empleos a conservar',
  'In English and Spanish. Short works best: "full stack", "analista funcional".':
    'En inglés y en español. Lo corto funciona mejor: "full stack", "analista funcional".',
  'A job with one of these in its title is dropped.': 'Un empleo con alguna de estas en el título se descarta.',
  'Words to search with': 'Palabras para buscar',
  'In English, general words such as "developer". For the international boards, LinkedIn, Indeed and Get on Board.':
    'En inglés, palabras generales como "developer". Para los portales internacionales, LinkedIn, Indeed y Get on Board.',
  'Such as "desarrollador", and names Spanish ads use as they are, such as "full stack". The only words Computrabajo and Bumeran get.':
    'Como "desarrollador", y nombres que los avisos en español usan tal cual, como "full stack". Son las únicas palabras que reciben Computrabajo y Bumeran.',
  'What ranks higher': 'Qué sube en el orden',
  'Jobs that mention these rank higher.': 'Los empleos que las mencionan quedan más arriba.',
  'Jobs outside these rules are dropped, however well they match.':
    'Los empleos fuera de estas reglas se descartan, por más que coincidan.',
  'Work type': 'Modalidad de trabajo',
  'Keep remote jobs that do not say where they are open to':
    'Conservar empleos remotos que no dicen para qué lugares están abiertos',
  'Office jobs': 'Empleos de oficina',
  'Cities you can work in': 'Ciudades donde puedes trabajar',
  'One per line.': 'Una por línea.',
  'Remote jobs': 'Empleos remotos',
  'Regions you can work from': 'Regiones desde donde puedes trabajar',
  'One per line, such as a country or LATAM. Europe and Brazil also bring office jobs you would move for, when they score 75 or more.':
    'Una por línea, como un país o LATAM. Europe y Brazil también traen empleos de oficina por los que te mudarías, cuando su puntaje es 75 o más.',
  'Write it with AI': 'Escribirlo con IA',
  'What to search for': 'Qué buscar',
  'Where you can work': 'Dónde puedes trabajar',
  Sections: 'Secciones',
  'Delete this target': 'Eliminar este objetivo',
  'A new target joins your searches as soon as it is saved.':
    'Un objetivo nuevo entra en tus búsquedas apenas se guarda.',
  'Your target jobs': 'Tus empleos objetivo',
  Add: 'Agregar',
  'Preferred keywords': 'Palabras clave preferidas',
  'Your CV skills': 'Habilidades de tu CV',
  'How new': 'Qué tan nuevo',
  Location: 'Ubicación',
  'In a digest': 'En un resumen',
  Searches: 'Búsquedas',
  'Order by searches': 'Ordenar por búsquedas',
  Returned: 'Devueltos',
  'Order by returned': 'Ordenar por devueltos',
  Kept: 'Conservados',
  'Order by kept': 'Ordenar por conservados',
  'Kept %': '% conservado',
  'Order by kept %': 'Ordenar por % conservado',
  New: 'Nuevos',
  'Order by new': 'Ordenar por nuevos',
  'Order by interested': 'Ordenar por "Interesa"',
  'Order by applied': 'Ordenar por postulados',
  'Order by skipped': 'Ordenar por descartados',
  Good: 'Buena',
  'Order by good match': 'Ordenar por buena coincidencia',
  Poor: 'Mala',
  'Order by poor match': 'Ordenar por mala coincidencia',
  'Avg score': 'Puntaje prom.',
  'Order by avg score': 'Ordenar por puntaje promedio',
  'Search word': 'Palabra de búsqueda',
  'Order by search word': 'Ordenar por palabra de búsqueda',
  Board: 'Portal',
  'Order by board': 'Ordenar por portal',
  'Returns nothing': 'No devuelve nada',
  'Nothing kept': 'Nada conservado',
  'Mostly turned down': 'Casi todo rechazado',
  'Brought jobs you liked': 'Trajo empleos que te gustaron',
  'Not searched lately': 'Sin búsquedas recientes',
  '{n} blocked##searches': ['{n} bloqueada', '{n} bloqueadas'],
  '{n} failed##searches': ['{n} falló', '{n} fallaron'],
  '{n} without jobs##searches': ['{n} sin empleos', '{n} sin empleos'],
  'All {n} worked##searches': ['La única funcionó', 'Las {n} funcionaron'],
  '{ok} of {runs} worked': '{ok} de {runs} funcionaron',
  'Find a word': 'Buscar una palabra',
  'All boards': 'Todos los portales',
  'Which words': 'Qué palabras',
  'All words': 'Todas las palabras',
  'Candidates to drop': 'Candidatas a quitar',
  '{n} rows': ['{n} fila', '{n} filas'],
  'No word matches. Change what is chosen above.': 'Ninguna palabra coincide. Cambia lo elegido arriba.',
  'No searches recorded per word yet. They are counted from the next search.':
    'Aún no hay búsquedas registradas por palabra. Se cuentan desde la próxima búsqueda.',
  'Whole feed, no word': 'Feed completo, sin palabra',
  'Returned is what the board answered, and Kept what one of your targets matched. A word searched many times with nothing kept, or with mostly Skipped and Poor match, is a candidate to drop.':
    'Devueltos es lo que respondió el portal, y Conservados lo que coincidió con alguno de tus objetivos. Una palabra buscada muchas veces sin nada conservado, o con casi todo Descartado y Mala coincidencia, es candidata a quitar.',
  'Learn from my ratings': 'Aprender de mis calificaciones',
  'Back to the default weights': 'Volver a los pesos predeterminados',
  'Weights updated and jobs re-scored': 'Pesos actualizados y empleos puntuados de nuevo',
  'Default weights restored': 'Pesos predeterminados restaurados',
  '{have} of {needed} needed': '{have} de {needed} necesarios',
  'The keyword score is built from five parts that share 100 points. Drag a bar to make a part count more or less; the others make room.':
    'El puntaje por palabras clave se arma con cinco partes que se reparten 100 puntos. Arrastra una barra para que una parte pese más o menos; las demás se ajustan.',
  'Save weights': 'Guardar pesos',
  'You set these weights on {date}. The mark on each bar is the default.':
    'Elegiste estos pesos el {date}. La marca en cada barra es el valor predeterminado.',
  'Learn them from your ratings': 'Aprenderlos de tus calificaciones',
  'The app can set the weights for you, from what sets apart the jobs you liked (rated a good match, or marked interested or applied) and the ones you turned down (poor match, or skipped). This replaces the weights above.':
    'La app puede ajustar los pesos por ti, según lo que distingue a los empleos que te gustaron (calificados como buena coincidencia, o marcados como Interesa o Postulado) de los que rechazaste (mala coincidencia, o descartados). Esto reemplaza los pesos de arriba.',
  'The keyword score uses the weights you set on {date}.':
    'El puntaje por palabras clave usa los pesos que elegiste el {date}.',
  'Jobs you liked': 'Empleos que te gustaron',
  'Jobs you turned down': 'Empleos que rechazaste',
  'Part of the score': 'Parte del puntaje',
  Default: 'Predeterminado',
  'In use': 'En uso',
  'Learned {date} from {liked} liked and {turnedDown} turned-down jobs. The mark on each bar is the default.':
    'Aprendido el {date} con {liked} empleos que te gustaron y {turnedDown} rechazados. La marca en cada barra es el valor predeterminado.',
  'The default weights are in use.': 'Se usan los pesos predeterminados.',
  'How each board’s last {n} searches went and what they found, then every job a target kept from it and what you did with it.':
    [
      'Cómo le fue a cada portal en su última búsqueda y qué encontró, y luego cada empleo que un objetivo conservó de él y qué hiciste con él.',
      'Cómo le fue a cada portal en sus últimas {n} búsquedas y qué encontraron, y luego cada empleo que un objetivo conservó de él y qué hiciste con él.',
    ],
  'A board that never brings an Interested may be worth switching off in Settings.':
    'Un portal que nunca trae un "Interesa" quizá convenga apagarlo en Configuración.',
  'No finished searches yet.': 'Aún no hay búsquedas terminadas.',
  'Last searches': 'Últimas búsquedas',
  Found: 'Encontrados',
  'The jobs each target kept, and what you did with them. A job kept by two targets counts for both.':
    'Los empleos que conservó cada objetivo, y qué hiciste con ellos. Un empleo conservado por dos objetivos cuenta para ambos.',
  'Nothing kept yet.': 'Aún no se conservó nada.',
  'On your shortlist': 'En Elegidos',
  'Not decided yet': 'Sin decidir',
  '{board} brought {kept} of the {n} jobs kept, and {applied} of your {applications}.': [
    '{board} trajo {kept} de {n} empleo conservado, y {applied} de tus {applications}.',
    '{board} trajo {kept} de los {n} empleos conservados, y {applied} de tus {applications}.',
  ],
  '{n} applications': ['{n} postulación', '{n} postulaciones'],
  '{board} brought {kept} of the {n} jobs kept.': [
    '{board} trajo {kept} de {n} empleo conservado.',
    '{board} trajo {kept} de los {n} empleos conservados.',
  ],
  'See boards': 'Ver portales',
  '{boards} kept {n} jobs and none made your shortlist.': [
    '{boards}: {n} empleo conservado y ninguno llegó a Elegidos.',
    '{boards}: {n} empleos conservados y ninguno llegó a Elegidos.',
  ],
  '{board} was blocked or failed in {bad} of its last {n} searches.': [
    '{board} fue bloqueado o falló en su última búsqueda.',
    '{board} fue bloqueado o falló en {bad} de sus últimas {n} búsquedas.',
  ],
  '{n} search words are candidates to drop: nothing kept, or mostly jobs you turned down.': [
    '{n} palabra de búsqueda es candidata a quitar: nada conservado, o casi todo empleos que rechazaste.',
    '{n} palabras de búsqueda son candidatas a quitar: nada conservado, o casi todo empleos que rechazaste.',
  ],
  'See them': 'Verlas',
  'The keyword score uses weights learned from your ratings on {date}.':
    'El puntaje por palabras clave usa pesos aprendidos de tus calificaciones el {date}.',
  'You have rated enough jobs for the app to learn what you like.':
    'Ya calificaste suficientes empleos para que la app aprenda qué te gusta.',
  'Learning from your ratings needs {liked} more liked and {turnedDown} more turned-down jobs.':
    'Para aprender de tus calificaciones faltan {liked} empleos que te gusten y {turnedDown} rechazados.',
  'Learning from your ratings needs {n} more liked jobs.': [
    'Para aprender de tus calificaciones falta {n} empleo más que te guste.',
    'Para aprender de tus calificaciones faltan {n} empleos más que te gusten.',
  ],
  'Learning from your ratings needs {n} more turned-down jobs.': [
    'Para aprender de tus calificaciones falta {n} empleo rechazado más.',
    'Para aprender de tus calificaciones faltan {n} empleos rechazados más.',
  ],
  'See learning': 'Ver aprendizaje',
  'Learn now': 'Aprender ahora',
  'Nothing to count yet': 'Aún no hay nada que contar',
  'Run a search. The jobs your targets keep, and what you do with them, are counted here.':
    'Haz una búsqueda. Los empleos que conservan tus objetivos, y lo que haces con ellos, se cuentan aquí.',
  '{n} jobs kept so far': ['{n} empleo conservado hasta ahora', '{n} empleos conservados hasta ahora'],
  'Worth a look': 'Vale la pena mirar',
  Overview: 'Resumen general',
  Boards: 'Portales',
  Targets: 'Objetivos',
  Learning: 'Aprendizaje',
  Views: 'Vistas',
  'Board results cover the last {n} searches': [
    'Los resultados por portal cubren la última búsqueda',
    'Los resultados por portal cubren las últimas {n} búsquedas',
  ],
  'Resume##a paused target': 'Reanudar',

  // Your CV
  'Job##kind of experience': 'Empleo',
  Freelance: 'Freelance',
  Project: 'Proyecto',
  Teaching: 'Docencia',
  Internship: 'Pasantía',
  Other: 'Otro',
  'Studying now': 'En curso',
  Paused: 'En pausa',
  'Your details': 'Tus datos',
  Experience: 'Experiencia',
  Education: 'Educación',
  'Skill group': 'Grupo de habilidades',
  Language: 'Idioma',
  name: 'nombre',
  'city and country': 'ciudad y país',
  headline: 'titular',
  email: 'correo',
  phone: 'teléfono',
  'company or client': 'empresa o cliente',
  role: 'puesto',
  'start date': 'fecha de inicio',
  'end date': 'fecha de fin',
  'what you did': 'qué hiciste',
  where: 'dónde',
  'degree or course': 'título o curso',
  'group name': 'nombre del grupo',
  skills: 'habilidades',
  language: 'idioma',
  level: 'nivel',
  '{section} {number}': '{section} {number}',
  missing: 'falta',
  '{where}: {problem}': '{where}: {problem}',
  '{where}, {field}: {problem}': '{where}, {field}: {problem}',
  '{name} could not be opened': 'No se pudo abrir {name}',
  'now##end date': 'actualidad',
  'No dates yet': 'Sin fechas todavía',
  'Pasted text': 'Texto pegado',
  'Pictures are not used while your contact details are kept from the model, because the app cannot check a picture for them. You can change that under Privacy in settings.':
    'No se usan imágenes mientras tus datos de contacto se le ocultan al modelo, porque la app no puede revisar si una imagen los tiene. Puedes cambiarlo en Privacidad, en la configuración.',
  'Pictures are off while your contact details are kept from the model (Settings, Privacy).':
    'Las imágenes están desactivadas mientras tus datos de contacto se le ocultan al modelo (Configuración, Privacidad).',
  '{model} cannot read pictures. Paste the text instead.': '{model} no puede leer imágenes. Pega el texto.',
  'This model cannot read pictures.': 'Este modelo no puede leer imágenes.',
  'Pictures work too.': 'También puedes agregar imágenes.',
  'It reads pictures too.': 'También lee imágenes.',
  'Whether it reads pictures is not checked yet: the first picture you add will tell.':
    'Todavía no se comprobó si lee imágenes: se sabrá con la primera que agregues.',
  'This file is too large (over {size} MB).': 'Este archivo es demasiado grande (más de {size} MB).',
  'Your message': 'Tu mensaje',
  Send: 'Enviar',
  'Send (Enter)': 'Enviar (Enter)',
  'https://… then press Enter': 'https://… y presiona Enter',
  'Link to add': 'Enlace para agregar',
  'Reading…': 'Leyendo…',
  Picture: 'Imagen',
  '{n} characters read': ['{n} carácter leído', '{n} caracteres leídos'],
  'Remove {name}': 'Quitar {name}',
  Remove: 'Quitar',
  'Add a model in settings to chat': 'Agrega un modelo en la configuración para chatear',
  'Answer, or say what to change': 'Responde, o di qué cambiar',
  'Tell it about your work, or add a CV': 'Cuéntale sobre tu trabajo, o agrega un CV',
  'Add a new job': 'Agregar un empleo nuevo',
  'Add a course or project': 'Agregar un curso o proyecto',
  'Add a document': 'Agregar un documento',
  'Tighten my descriptions': 'Acortar mis descripciones',
  'Set up a job search': 'Crear una búsqueda de empleo',
  'Change a job search': 'Cambiar una búsqueda de empleo',
  'Add a CV as PDF': 'Agregar un CV en PDF',
  'Add a link': 'Agregar un enlace',
  'Write it from scratch': 'Escribirlo desde cero',
  '{list} and {n} more': '{list} y {n} más',
  'Job search: {name}': 'Búsqueda de empleo: {name}',
  'Keeps jobs whose title has:': 'Conserva empleos cuyo título tiene:',
  'Searches the boards for:': 'Busca en los portales:',
  'Good signs in a posting:': 'Buenas señales en un aviso:',
  'Drops titles with:': 'Descarta títulos con:',
  'Saved. It looks in the same places as "{name}". {review}.':
    'Guardado. Busca en los mismos lugares que "{name}". {review}.',
  'Review it in Target jobs': 'Revísalo en Empleos objetivo',
  'Saving...': 'Guardando...',
  'Save this job search': 'Guardar esta búsqueda de empleo',
  'Nothing is searched until you run a search.': 'No se busca nada hasta que inicies una búsqueda.',
  'To build or change it by chatting, {link}. You can still edit the profile by hand.':
    'Para armarlo o cambiarlo chateando, {link}. Igual puedes editar el perfil a mano.',
  'add a model in settings': 'agrega un modelo en la configuración',
  'What is new in your work?': '¿Qué hay de nuevo en tu trabajo?',
  'Let’s build your profile': 'Armemos tu perfil',
  'Tell it what changed, or add a document. It updates the profile beside this chat, and you save when it looks right.':
    'Cuéntale qué cambió, o agrega un documento. Actualiza el perfil junto a este chat, y tú guardas cuando esté bien.',
  'Add an old CV, a link or a few notes. It writes the profile, then asks about one missing thing at a time.':
    'Agrega un CV viejo, un enlace o unas notas. Escribe el perfil y luego pregunta por lo que falta, una cosa a la vez.',
  Assistant: 'Asistente',
  You: 'Tú',
  'A job search could not be drafted: {problem}': 'No se pudo preparar una búsqueda de empleo: {problem}',
  'Reading and updating your profile. This can take a minute.':
    'Leyendo y actualizando tu perfil. Puede tardar un minuto.',
  'Those pictures are too large to send together. Remove some and add them in a second round.':
    'Esas imágenes son demasiado grandes para enviarlas juntas. Quita algunas y agrégalas en una segunda ronda.',
  '+ Add': '+ Agregar',
  'Nothing here yet.': 'Todavía no hay nada aquí.',
  Started: 'Inicio',
  '2021-03 or 2021': '2021-03 o 2021',
  Ended: 'Fin',
  'Empty if still going on': 'Vacío si sigue en curso',
  'Saved {date}': 'Guardado el {date}',
  'Nothing saved yet': 'Nada guardado todavía',
  'Profile saved': 'Perfil guardado',
  'Save profile': 'Guardar perfil',
  'Go back to your saved profile': 'Volver a tu perfil guardado',
  'Clear the profile': 'Borrar el perfil',
  'Undo changes': 'Deshacer cambios',
  'Or paste the JSON here': 'O pega el JSON aquí',
  'CV JSON': 'JSON del CV',
  'That is not valid JSON. Check for missing commas or quotes.':
    'Eso no es JSON válido. Revisa si faltan comas o comillas.',
  'CV saved': 'CV guardado',
  'Choose CV file': 'Elegir archivo del CV',
  '← Back to the profile': '← Volver al perfil',
  'Upload a JSON file': 'Subir un archivo JSON',
  'For a ready-made profile file. It replaces your saved CV at once.':
    'Para un archivo de perfil ya armado. Reemplaza tu CV guardado de inmediato.',
  'JSON file': 'Archivo JSON',
  'Save pasted CV': 'Guardar el CV pegado',
  'Expected format': 'Formato esperado',
  'Experience type: employment, freelance, project, teaching, internship or other. Education status: completed, paused or in_progress. Use null as endDate for current roles.':
    'Tipo de experiencia (type): employment, freelance, project, teaching, internship u other. Estado de la educación (status): completed, paused o in_progress. Usa null como endDate en los puestos actuales.',
  'Your profile appears here.': 'Tu perfil aparece aquí.',
  'It is what jobs are rated against and what your applications are written from. You can correct every field before saving.':
    'Con él se califican los empleos y se escriben tus postulaciones. Puedes corregir cada campo antes de guardar.',
  'Fill it in by hand': 'Completarlo a mano',
  'Still needed before it can be saved:': 'Falta esto para poder guardarlo:',
  'Your name': 'Tu nombre',
  'One line that says what you do': 'Una línea que diga qué haces',
  Headline: 'Titular',
  'City and country': 'Ciudad y país',
  Email: 'Correo',
  Phone: 'Teléfono',
  'LinkedIn or portfolio': 'LinkedIn o portafolio',
  'The app fills in email, phone and link itself; the model never sees them.':
    'La app completa el correo, el teléfono y el enlace por su cuenta; el modelo nunca los ve.',
  'New experience': 'Experiencia nueva',
  'Remove this experience': 'Quitar esta experiencia',
  Role: 'Puesto',
  'Company or client': 'Empresa o cliente',
  Kind: 'Tipo',
  'What you did, one thing per line': 'Qué hiciste, una cosa por línea',
  'New education': 'Estudio nuevo',
  'Remove this education': 'Quitar este estudio',
  'Degree or course': 'Título o curso',
  Where: 'Dónde',
  Status: 'Estado',
  Skills: 'Habilidades',
  Group: 'Grupo',
  'Skills, separated by commas': 'Habilidades, separadas por comas',
  'Remove this group': 'Quitar este grupo',
  Languages: 'Idiomas',
  'Native, C1, B2…': 'Nativo, C1, B2…',
  Level: 'Nivel',
  'Remove this language': 'Quitar este idioma',
  'Answers for application forms, such as expected pay, are under {answers}. {upload}.':
    'Las respuestas para formularios de postulación, como el sueldo pretendido, están en {answers}. {upload}.',
  'Upload a JSON file instead': 'O sube un archivo JSON',
  Conversation: 'Conversación',
  'Add a model in Settings to chat': 'Agrega un modelo en Configuración para chatear',
  'The writing model answers here. Change it in Settings.':
    'Aquí responde el modelo de redacción. Cámbialo en Configuración.',
  'The everyday model answers here. Change it in Settings.':
    'Aquí responde el modelo de uso diario. Cámbialo en Configuración.',
  'No model set': 'Sin modelo',
  'Writing model: {model}': 'Modelo de redacción: {model}',
  'Everyday model: {model}': 'Modelo de uso diario: {model}',
  Profile: 'Perfil',
  'Add PDFs or pictures': 'Agregar PDF o imágenes',
  'Add PDFs': 'Agregar PDF',
  'Add a file': 'Agregar un archivo',
  'Add a page by its link': 'Agregar una página por su enlace',
  'Enter to send. The app reads PDFs, links and long pasted text itself and keeps none of it.':
    'Enter para enviar. La app lee por su cuenta los PDF, los enlaces y el texto largo pegado, y no guarda nada de eso.',
  'Your profile': 'Tu perfil',
  'Chat##cv': 'Chat',
  'Finished##studies': 'Terminado',

  // Settings and Form answers
  'Models saved': 'Modelos guardados',
  'Search settings saved': 'Configuración de búsqueda guardada',
  'Browser window saved': 'Ventana del navegador guardada',
  'Daily digest saved': 'Resumen diario guardado',
  'Privacy saved': 'Privacidad guardada',
  'Everyday model': 'Modelo de uso diario',
  'Writing model': 'Modelo de redacción',
  'Writing model (optional)': 'Modelo de redacción (opcional)',
  None: 'Ninguno',
  'No models yet. Add one below to rate jobs and use the AI helpers.':
    'Aún no hay modelos. Agrega uno abajo para calificar empleos y usar las ayudas de IA.',
  'No everyday model is chosen, so jobs are ranked by keywords only and the AI helpers are off.':
    'No hay un modelo de uso diario elegido, así que los empleos se ordenan solo por palabras clave y las ayudas de IA están apagadas.',
  'key saved': 'clave guardada',
  'reads pictures': 'lee imágenes',
  'no pictures': 'sin imágenes',
  'Used as everyday model and writing model.': 'Se usa como modelo de uso diario y modelo de redacción.',
  'Used as everyday model.': 'Se usa como modelo de uso diario.',
  'Used as writing model.': 'Se usa como modelo de redacción.',
  Test: 'Probar',
  Edit: 'Editar',
  'Testing...': 'Probando...',
  '{name} works ({ms} ms). It reads pictures.': '{name} funciona ({ms} ms). Lee imágenes.',
  '{name} works ({ms} ms). It does not read pictures.': '{name} funciona ({ms} ms). No lee imágenes.',
  '{name} works ({ms} ms).': '{name} funciona ({ms} ms).',
  'Remove {name}? Your everyday model and writing model will become empty.':
    '¿Quitar {name}? Tu modelo de uso diario y tu modelo de redacción quedarán vacíos.',
  'Remove {name}? Your everyday model will become empty.': '¿Quitar {name}? Tu modelo de uso diario quedará vacío.',
  'Remove {name}? Your writing model will become empty.': '¿Quitar {name}? Tu modelo de redacción quedará vacío.',
  'Remove {name}?': '¿Quitar {name}?',
  'Model removed': 'Modelo quitado',
  'Model name': 'Nombre del modelo',
  'Key saved. Leave blank to keep it': 'Clave guardada. Déjalo vacío para conservarla',
  'Paste your API key (leave empty for a local server)': 'Pega tu clave de API (déjalo vacío para un servidor local)',
  'Model saved': 'Modelo guardado',
  'Edit {name}': 'Editar {name}',
  'Add a model': 'Agregar un modelo',
  'Claude Code (your Claude plan)': 'Claude Code (tu plan de Claude)',
  "For a Claude plan without an API key: it answers through the Claude Code program signed in on this computer. No key is needed. Model can be haiku (fast), sonnet or opus. The app's window starts the connection by itself once the model is saved.":
    'Para un plan de Claude sin clave de API: responde a través del programa Claude Code con la sesión iniciada en esta computadora. No hace falta una clave. El modelo puede ser haiku (rápido), sonnet u opus. La ventana de la app inicia la conexión sola una vez guardado el modelo.',
  'API address': 'Dirección de la API',
  Model: 'Modelo',
  'API key': 'Clave de API',
  'Stored on this computer only. It is never shown again.':
    'Se guarda solo en esta computadora. No se vuelve a mostrar.',
  'Save model': 'Guardar modelo',
  Cancel: 'Cancelar',
  Models: 'Modelos',
  'Save the AI models you can use, then choose which one does each job.':
    'Guarda los modelos de IA que puedes usar y luego elige cuál hace cada tarea.',
  'Suggests search settings and rates how well jobs fit. Pick something cheap and fast.':
    'Sugiere la configuración de búsqueda y califica qué tan bien encajan los empleos. Elige uno barato y rápido.',
  'Writes tailored resumes and cover letters. Without one, copy a prompt into any AI site.':
    'Escribe CV y cartas de presentación a medida. Sin uno, copia un prompt en cualquier sitio de IA.',
  'Screen for the browser window': 'Pantalla para la ventana del navegador',
  'Second screen (or this one if there is only one)': 'Segunda pantalla (o esta, si hay una sola)',
  'Main screen': 'Pantalla principal',
  'Leave blank to find Chrome or Chromium automatically':
    'Déjalo vacío para encontrar Chrome o Chromium automáticamente',
  'https://... (optional)': 'https://... (opcional)',
  'Address to open': 'Dirección para abrir',
  'Display {number}: {size} (main)': 'Pantalla {number}: {size} (principal)',
  'Display {number}: {size}': 'Pantalla {number}: {size}',
  'Detected: {screens}': 'Detectadas: {screens}',
  '{size} (main)': '{size} (principal)',
  'Screens could not be detected, so the window opens wherever the system puts it.':
    'No se pudieron detectar las pantallas, así que la ventana se abre donde el sistema la ponga.',
  'Saved. Type a new one to replace it': 'Guardado. Escribe uno nuevo para reemplazarlo',
  'Paste the token @BotFather gave you': 'Pega el token que te dio @BotFather',
  'Filled in by "Find my chat"': 'Lo completa "Buscar mi chat"',
  'Chat found: {name}': 'Chat encontrado: {name}',
  'Chat found': 'Chat encontrado',
  'Test message sent': 'Mensaje de prueba enviado',
  'Browser window opened': 'Ventana del navegador abierta',
  'Job boards': 'Portales de empleo',
  '{board} (unavailable: {reason})': '{board} (no disponible: {reason})',
  Country: 'País',
  'Where you live. Decides which job boards can be used, which offices are near you and your currency.':
    'Dónde vives. Define qué portales se pueden usar, qué oficinas te quedan cerca y tu moneda.',
  'no jobs in {country}': 'sin empleos en {country}',
  'Results per query': 'Resultados por consulta',
  'Only jobs from the last (hours)': 'Solo empleos de las últimas (horas)',
  'Jobs to rate with AI per target': 'Empleos a calificar con IA por objetivo',
  'Only the best-looking jobs are rated by the model. Lower this if your provider limits requests.':
    'El modelo califica solo los empleos que mejor se ven. Baja este número si tu proveedor limita las solicitudes.',
  'Result pages per search (LinkedIn and browser-based boards)':
    'Páginas de resultados por búsqueda (LinkedIn y portales que usan el navegador)',
  'Each page has 10 to 20 jobs. More pages means slower, more polite-to-the-site searches.':
    'Cada página tiene de 10 a 20 empleos. Más páginas significa búsquedas más lentas y más cuidadosas con el sitio.',
  'Search words per board, per search': 'Palabras de búsqueda por portal, por búsqueda',
  'Search words from all your targets are pooled and each board gets up to this many per search. Fewer means faster searches and less chance of a board blocking you.':
    'Las palabras de búsqueda de todos tus objetivos se juntan y cada portal recibe hasta esta cantidad por búsqueda. Menos significa búsquedas más rápidas y menos riesgo de que un portal te bloquee.',
  'Company job boards': 'Portales de empleo de empresas',
  'One per line, for the "Company job boards" source: greenhouse:, lever: or ashby: followed by the company name in the address of its jobs page (job-boards.greenhouse.io/gitlab is greenhouse:gitlab). Every open job there is read, not only new ones.':
    'Uno por línea, para la fuente "Company job boards": greenhouse:, lever: o ashby: seguido del nombre de la empresa en la dirección de su página de empleos (job-boards.greenhouse.io/gitlab es greenhouse:gitlab). Se leen todos los empleos abiertos allí, no solo los nuevos.',
  'Browser window': 'Ventana del navegador',
  'Some job boards only work in a real browser window, which opens by itself while searching.':
    'Algunos portales solo funcionan en una ventana real del navegador, que se abre sola durante la búsqueda.',
  'Open it on': 'Abrirla en',
  'Chrome or Chromium location': 'Ubicación de Chrome o Chromium',
  'Keep the window open after a search finishes': 'Dejar la ventana abierta cuando termina una búsqueda',
  'Open browser window': 'Abrir ventana del navegador',
  'Use this to look at a site yourself, or to log in or accept cookies once.':
    'Úsala para mirar un sitio por tu cuenta, o para iniciar sesión o aceptar cookies una vez.',
  'Daily digest': 'Resumen diario',
  'The daily search sends its new matches to you on Telegram. In Telegram, message @BotFather, send /newbot and paste the token it gives you here. Then send your new bot any message and press "Find my chat".':
    'La búsqueda diaria te envía sus coincidencias nuevas por Telegram. En Telegram, escríbele a @BotFather, envía /newbot y pega aquí el token que te da. Después envíale cualquier mensaje a tu bot nuevo y presiona "Buscar mi chat".',
  'Bot token': 'Token del bot',
  Chat: 'Chat',
  'Find my chat': 'Buscar mi chat',
  'Send test message': 'Enviar mensaje de prueba',
  'Most jobs per digest': 'Máximo de empleos por resumen',
  'Each job is its own message with buttons. The rest wait in Matches.':
    'Cada empleo es un mensaje aparte con botones. El resto espera en Coincidencias.',
  'Lowest score to include': 'Puntaje mínimo para incluir',
  'Jobs that score below this stay in the app and are not sent.':
    'Los empleos con un puntaje menor quedan en la app y no se envían.',
  Privacy: 'Privacidad',
  'When the AI builds your profile from what you add, the app first removes emails, phone numbers and links, and fills in those fields itself. The model still sees your name, city and work history.':
    'Cuando la IA arma tu perfil con lo que agregas, la app primero quita correos, números de teléfono y enlaces, y completa esos campos ella misma. El modelo igual ve tu nombre, tu ciudad y tu historial laboral.',
  'Let the model see my contact details': 'Permitir que el modelo vea mis datos de contacto',
  'Leaving this off means more typing for you: pictures cannot be used, because the app cannot check them, and any contact detail the app misses you fill in by hand. Turn it on if you do not mind the model seeing them.':
    'Dejarlo apagado significa que escribes más: no se pueden usar imágenes, porque la app no puede revisarlas, y cualquier dato de contacto que la app no encuentre lo completas a mano. Enciéndelo si no te molesta que el modelo los vea.',
  Appearance: 'Apariencia',
  'The frosted glass, the moving light and the springy motion ask more of the computer. Turn them down if the app feels slow or the fan starts. This is kept in this browser and applies at once.':
    'El vidrio esmerilado, la luz que se mueve y el movimiento elástico le exigen más a la computadora. Bájalos si la app se siente lenta o arranca el ventilador. Esto se guarda en este navegador y se aplica al instante.',
  'Visual effects': 'Efectos visuales',
  'The language of the app. It does not change which jobs are searched or how they are matched.':
    'El idioma de la app. No cambia qué empleos se buscan ni cómo se comparan.',
  Look: 'Aspecto',
  'Frosted glass': 'Vidrio esmerilado',
  'Liquid glass': 'Vidrio líquido',
  'Glass, light and motion': 'Vidrio, luz y movimiento',
  'Glass, nothing moves': 'Vidrio, nada se mueve',
  'Plain: no blur or light (lightest on the computer)':
    'Simple: sin desenfoque ni luz (lo más liviano para la computadora)',
  'First name': 'Nombre',
  'Only needed when your full name has more than two words':
    'Solo hace falta si tu nombre completo tiene más de dos palabras',
  'Last name': 'Apellido',
  'GitHub link': 'Enlace de GitHub',
  'Portfolio or website': 'Portafolio o sitio web',
  'English level': 'Nivel de inglés',
  'For example: C2. Empty: taken from your CV': 'Por ejemplo: C2. Vacío: se toma de tu CV',
  'Expected monthly pay in US dollars': 'Sueldo mensual pretendido en dólares estadounidenses',
  'Digits only, for example 1500. Questions about pay count as monthly unless they say otherwise':
    'Solo dígitos, por ejemplo 1500. Las preguntas sobre sueldo se toman como mensuales salvo que digan otra cosa',
  'Expected monthly pay in your currency ({currency})': 'Sueldo mensual pretendido en tu moneda ({currency})',
  'Gross, digits only. Used when a form from your country names no currency':
    'En bruto, solo dígitos. Se usa cuando un formulario de tu país no nombra ninguna moneda',
  'When you can start': 'Cuándo puedes empezar',
  'For example: Immediately': 'Por ejemplo: Immediately',
  'EU citizenship': 'Ciudadanía de la UE',
  'For example: Italian. Mentioned in CVs and cover letters for jobs in Europe only':
    'Por ejemplo: Italian. Se menciona en los CV y las cartas de presentación solo para empleos en Europa',
  'About you': 'Sobre ti',
  'Pay and start': 'Sueldo e inicio',
  'The browser extension fills application forms with your CV’s contact details and these answers. Anything left empty here is left for you to fill in.':
    'La extensión del navegador completa los formularios de postulación con los datos de contacto de tu CV y estas respuestas. Lo que dejes vacío aquí queda para que lo completes tú.',
  'Your questions': 'Tus preguntas',
  'Includes the ones you save from a form. The everyday model recognizes other wordings of the same question.':
    'Incluye las que guardas desde un formulario. El modelo de uso diario reconoce otras formas de hacer la misma pregunta.',
  'Suggested questions': 'Preguntas sugeridas',
  'The ones that came up most in real application forms. Answer what you can; empty ones are ignored, and short answers work in both languages. Answered ones move to Your questions when you save.':
    'Las que más aparecieron en formularios de postulación reales. Responde lo que puedas; las vacías se ignoran, y las respuestas cortas sirven en los dos idiomas. Las respondidas pasan a Tus preguntas cuando guardas.',
  'For example: LinkedIn': 'Por ejemplo: LinkedIn',
  'Usually: No': 'Normalmente: No',
  'For example: UTC-3': 'Por ejemplo: UTC-3',
  'Save answers': 'Guardar',
  'Countries where you can work without a visa': 'Países donde puedes trabajar sin visa',
  'Separated by commas': 'Separados por comas',
  'No saved questions yet. Add one, answer a suggested one, or save one from a form with the extension.':
    'Aún no hay preguntas guardadas. Agrega una, responde una sugerida o guarda una desde un formulario con la extensión.',
  'Question, as a form asks it': 'Pregunta, tal como la hace un formulario',
  Question: 'Pregunta',
  'Your answer': 'Tu respuesta',
  Answer: 'Respuesta',
  'Remove this question': 'Quitar esta pregunta',
  'Question removed': 'Pregunta quitada',
  'Find a question': 'Buscar una pregunta',
  'Answers saved': 'Respuestas guardadas',
  '{count} of {total}': '{count} de {total}',
  'Add a question': 'Agregar una pregunta',
  'From forms in English': 'De formularios en inglés',
  'From forms in Spanish': 'De formularios en español',
  'You have answered every suggested question. They are under Your questions.':
    'Respondiste todas las preguntas sugeridas. Están en Tus preguntas.',
  'Try them on a practice form: {english}, {spanish} or {tricky}. {manual}.':
    'Pruébalas en un formulario de práctica: {english}, {spanish} o {tricky}. {manual}.',
  'English##practice form': 'inglés',
  'Spanish##practice form': 'español',
  'tricky cases': 'casos difíciles',
  'Manual and checklist': 'Manual y lista de pruebas',

  // Manual and checklist (frontend/practice)
  'Starting the app': 'Iniciar la app',
  'Windows. The Linux Mint steps are at the end.': 'Windows. Los pasos para Linux Mint están al final.',
  'Start the app with "Job matches.exe".': 'Inicia la app con "Job matches.exe".',
  'App, Pages and AI models all say Running, and Open the app shows your matches.':
    'App, Pages y AI models dicen Running, y Open the app muestra tus coincidencias.',
  'Open the job-parser folder and double-click "Job matches.exe".':
    'Abre la carpeta job-parser y haz doble clic en "Job matches.exe".',
  'Wait until the three dots are green.': 'Espera hasta que los tres puntos estén en verde.',
  'Press Open the app. It opens in your browser.': 'Presiona Open the app. Se abre en tu navegador.',
  'Close or minimize the window when it is in the way: it becomes an icon beside the clock and the app stays on. Click the icon to see the window again.':
    'Cierra o minimiza la ventana cuando te estorbe: se convierte en un ícono junto al reloj y la app sigue encendida. Haz clic en el ícono para ver la ventana otra vez.',
  'Windows may keep the icon behind the small arrow beside the clock; drag it out to have it always in view. To have the program at hand, right-click its icon in the taskbar and pin it. Do not move the file out of the folder; use a shortcut instead. If the file is not there, run setup.ps1.':
    'Windows puede dejar el ícono detrás de la flechita junto al reloj; arrástralo afuera para tenerlo siempre a la vista. Para tener el programa a mano, haz clic derecho en su ícono de la barra de tareas y ánclalo. No saques el archivo de la carpeta; usa un acceso directo. Si el archivo no está, ejecuta setup.ps1.',
  'Ask the AI for a cover letter and watch the log while it writes.':
    'Pídele a la IA una carta de presentación y mira el registro mientras escribe.',
  'The log says "Writing a cover letter for" that job, and later that it is ready.':
    'El registro dice "Writing a cover letter for" ese empleo, y más tarde que está lista.',
  'Open Matches': 'Abrir Coincidencias',
  'Put the launcher window where you can see it next to your browser.':
    'Pon la ventana de la app donde puedas verla junto a tu navegador.',
  'In Matches, open any job and go down to "Apply".':
    'En Coincidencias, abre cualquier empleo y baja hasta "Postularse".',
  'Choose Cover letter only and press Write with API. The AI writes a letter for that job and saves it there; it is not sent to anyone.':
    'Elige Solo la carta de presentación y presiona Escribir con la API. La IA escribe una carta para ese empleo y la guarda ahí; no se le envía a nadie.',
  'Watch the new lines in the launcher.': 'Mira las líneas nuevas en la ventana de la app.',
  'Lines in red are problems. Press Copy log and paste it to Claude.':
    'Las líneas en rojo son problemas. Presiona Copy log y pégalo en Claude.',
  'Searches, forms and Telegram write there too. Scroll up to read older lines. The log of the last start is also saved as launcher.log in the same folder.':
    'Las búsquedas, los formularios y Telegram también escriben ahí. Sube para leer líneas anteriores. El registro del último inicio también se guarda como launcher.log en la misma carpeta.',
  'Close the launcher window, click its icon beside the clock, then press Quit and open it again.':
    'Cierra la ventana de la app, haz clic en su ícono junto al reloj, luego presiona Quit y ábrela otra vez.',
  'Closing leaves the app working and the icon brings the window back. After Quit the app page stops working, until you open the launcher again.':
    'Al cerrarla la app sigue funcionando y el ícono trae de vuelta la ventana. Después de Quit la página de la app deja de funcionar, hasta que abras la ventana de la app otra vez.',
  'Press Stop to turn the app off and keep the window, or Quit to turn off everything. Quit is also in the menu of the icon beside the clock: right-click it. Closing the window does not stop the app.':
    'Presiona Stop para apagar la app y dejar la ventana, o Quit para apagar todo. Quit también está en el menú del ícono junto al reloj: haz clic derecho en él. Cerrar la ventana no detiene la app.',
  'Press Restart to turn it off and on again in one step: after an update, or when something stopped by itself.':
    'Presiona Restart para apagarla y encenderla de nuevo en un solo paso: después de una actualización, o cuando algo se detuvo solo.',
  'It asks first if a search is running. "Elsewhere" means the app was already running, for example in a terminal: the launcher leaves that copy alone.':
    'Pregunta antes si hay una búsqueda en curso. "Elsewhere" significa que la app ya estaba funcionando, por ejemplo en una terminal: la ventana de la app no toca esa copia.',
  'The app': 'La app',
  'About 10 minutes, on your computer.': 'Unos 10 minutos, en tu computadora.',
  'Open a job in Matches and read why it ranks there.':
    'Abre un empleo en Coincidencias y lee por qué está en ese lugar.',
  'The reason makes sense for you, and the link opens the original posting.':
    'El motivo tiene sentido para ti, y el enlace abre el aviso original.',
  'Start the app with its launcher and open Matches.': 'Inicia la app desde su ventana y abre Coincidencias.',
  'The lists at the top hold your jobs by decision: To review (new ones), Shortlist (marked Interested) and Applied. The number beside each is how many it holds. "Just in" marks jobs found since your last visit.':
    'Las listas de arriba tienen tus empleos según tu decisión: Revisar (los nuevos), Elegidos (los marcados Interesa) y Postulado. El número junto a cada una es cuántos tiene. "Recién llegado" marca los empleos encontrados desde tu última visita.',
  'To find a job you remember, type part of its title, company or place in the search box. Esc clears it.':
    'Para encontrar un empleo que recuerdas, escribe parte de su título, empresa o lugar en el cuadro de búsqueda. Esc lo borra.',
  'Pick a target and an order at the top: Best match first, Newest first, Pay in USD/EUR first, or Remote first.':
    'Elige un objetivo y un orden arriba: Mejores primero, Más recientes primero, Pago USD/EUR primero o Remotos primero.',
  'Press a job. Its details open with your decision at the top, then the main facts, "Why it ranks here", the description, and the steps to apply.':
    'Presiona un empleo. Se abren sus detalles con tu decisión arriba, luego los datos principales, "Por qué está en este lugar", la descripción y los pasos para postularte.',
  'Press Next and Previous, or the up and down arrow keys in the list, to go through the jobs one by one.':
    'Presiona Siguiente y Anterior, o las flechas arriba y abajo del teclado en la lista, para recorrer los empleos uno por uno.',
  'Keyboard: the down arrow or J opens the next job and the up arrow or K the previous one (click in the job text first and the arrows scroll it instead), I marks it Interested, S skips it, and / jumps to the search box. The keys do nothing while you type in a box.':
    'Teclado: la flecha abajo o J abre el empleo siguiente y la flecha arriba o K el anterior (si antes haces clic en el texto del empleo, las flechas lo desplazan), I lo marca Interesa, S lo descarta y / salta al cuadro de búsqueda. Las teclas no hacen nada mientras escribes en un cuadro.',
  'Press "Open the original posting" to see it on its site.':
    'Presiona "Abrir el aviso original" para verlo en su sitio.',
  'The score goes from 0 to 100. It mixes keywords from your target and CV with how well the everyday model thinks you fit. Old jobs move to Archived; choose it under More, beside the lists, to see them.':
    'El puntaje va de 0 a 100. Combina palabras clave de tu objetivo y tu CV con qué tan bien cree el modelo de uso diario que encajas. Los empleos viejos pasan a Archivado; elígelo en Más, junto a las listas, para verlos.',
  'Add a job you found yourself by pasting its link.':
    'Agrega un empleo que encontraste por tu cuenta pegando su enlace.',
  'The details are right, and after saving it opens with a score and the Interested mark.':
    'Los detalles son correctos, y al guardarlo se abre con un puntaje y la marca Interesa.',
  'In Matches, press "Add a job from a link" at the top.':
    'En Coincidencias, presiona "Agregar empleo por enlace" arriba.',
  'Paste the link of a job you found anywhere. You can paste several, one per line. Press Read.':
    'Pega el enlace de un empleo que hayas encontrado en cualquier lado. Puedes pegar varios, uno por línea. Presiona Leer.',
  'Check the title, company, place and the rest, and correct what is wrong. Read any notice above them: it tells you if the job looks repeated, old or outside your places.':
    'Revisa el título, la empresa, el lugar y lo demás, y corrige lo que esté mal. Lee cualquier aviso que aparezca arriba: te dice si el empleo parece repetido, viejo o fuera de tus lugares.',
  'Press Save and rate. The job opens with its score, marked as Interested.':
    'Presiona Guardar y calificar. El empleo se abre con su puntaje, marcado Interesa.',
  'Some sites, such as Indeed, block automatic reading. Then open the page, select all its text, copy it, paste it in the box and press Read this text. Jobs you add are always kept, even if no target asks for them.':
    'Algunos sitios, como Indeed, bloquean la lectura automática. En ese caso abre la página, selecciona todo su texto, cópialo, pégalo en el cuadro y presiona Leer este texto. Los empleos que agregas siempre se conservan, aunque ningún objetivo los pida.',
  'Mark one job Good match and another Poor match, then reload the page.':
    'Marca un empleo como Buena coincidencia y otro como Mala coincidencia, luego recarga la página.',
  'Both marks are still there. Rate for real: the app learns after 10 of each.':
    'Las dos marcas siguen ahí. Califica en serio: la app aprende después de 10 de cada una.',
  'Open a job in Matches.': 'Abre un empleo en Coincidencias.',
  'At the top of the job, press Interested, Applied or Skipped to say what you will do with it.':
    'Arriba del empleo, presiona Interesa, Postulado o Descartado para decir qué harás con él.',
  'Press Good match or Poor match to say whether the app was right to show it. Press it again to take it off.':
    'Presiona Buena coincidencia o Mala coincidencia para decir si la app hizo bien en mostrarlo. Presiónalo otra vez para quitarlo.',
  'Write anything you want to remember in the notes; they save when you click elsewhere.':
    'Escribe en las notas lo que quieras recordar; se guardan cuando haces clic en otro lado.',
  'Interested puts the job in the extension’s list. Skipped hides it and opens the next job; press Undo in the corner if it was a mistake. A job you mark moves to its list and stays open; Next goes on from where it was. To see skipped jobs, choose Skipped under More.':
    'Interesa pone el empleo en la lista de la extensión. Descartado lo oculta y abre el empleo siguiente; presiona Deshacer en la esquina si fue un error. Un empleo que marcas pasa a su lista y sigue abierto; Siguiente continúa desde donde estaba. Para ver los empleos descartados, elige Descartado en Más.',
  'Have the AI write a CV and a cover letter for a job you like.':
    'Haz que la IA escriba un CV y una carta de presentación para un empleo que te guste.',
  'Both appear below the button in under a minute and say nothing untrue about you.':
    'Los dos aparecen debajo del botón en menos de un minuto y no dicen nada falso sobre ti.',
  'In Matches, open the job and go down to "Apply".': 'En Coincidencias, abre el empleo y baja hasta "Postularse".',
  'Choose what to write: Resume and cover letter, Resume only, or Cover letter only.':
    'Elige qué escribir: CV y carta de presentación, Solo el CV o Solo la carta de presentación.',
  'Press Write with API and wait. The AI adapts your CV to the job and writes a letter. Both appear in step 2, ready to download as PDF, and stay saved with the job.':
    'Presiona Escribir con la API y espera. La IA adapta tu CV al empleo y escribe una carta. Los dos aparecen en el paso 2, listos para descargar en PDF, y quedan guardados con el empleo.',
  'Copy prompt, under "Other ways", does the same without using your model: it copies your CV and the job so you can paste them into any AI site.':
    'Copiar prompt, bajo "Otras formas", hace lo mismo sin usar tu modelo: copia tu CV y el empleo para que los pegues en cualquier sitio de IA.',
  'Download both as PDF files and open them.': 'Descarga los dos como archivos PDF y ábrelos.',
  'They are in your Downloads folder, named after you and the company, and look ready to send.':
    'Están en tu carpeta Descargas, con tu nombre y el de la empresa, y se ven listos para enviar.',
  'In Matches, open a job that already has a CV or a letter written and go down to "Apply".':
    'En Coincidencias, abre un empleo que ya tenga un CV o una carta escritos y baja hasta "Postularse".',
  'Press Download resume PDF or Download cover letter PDF. Each takes a few seconds.':
    'Presiona Descargar el CV en PDF o Descargar la carta en PDF. Cada uno tarda unos segundos.',
  'Open the files from your browser’s downloads and read them before sending.':
    'Abre los archivos desde las descargas de tu navegador y léelos antes de enviarlos.',
  'Those buttons give you the newest version. To get an older one, open it in the list below them and press its own Download PDF.':
    'Esos botones te dan la versión más nueva. Para obtener una anterior, ábrela en la lista de abajo y presiona su propio Descargar PDF.',
  'Check your four active targets: job titles, words to skip, and regions.':
    'Revisa tus cuatro objetivos activos: títulos de empleo, palabras a omitir y regiones.',
  'They describe jobs you would take, and the regions are the ones you can work from.':
    'Describen empleos que aceptarías, y las regiones son aquellas desde las que puedes trabajar.',
  'Open Target jobs': 'Abrir Empleos objetivo',
  'Open Target jobs and pick one in the list on the left. It opens on the right.':
    'Abre Empleos objetivo y elige uno en la lista de la izquierda. Se abre a la derecha.',
  'Under "What to search for", change the lists by hand, one item per line. "Job titles to keep" decides which jobs stay; "Search words" are what the boards are asked for. "Where you can work" has the places.':
    'En "Qué buscar", cambia las listas a mano, un elemento por línea. "Títulos de empleo a conservar" decide qué empleos se quedan; "Palabras de búsqueda" es lo que se les pide a los portales. "Dónde puedes trabajar" tiene los lugares.',
  'Or open "Write it with AI", write what you want in "What should change?", press Suggest changes, and review what it lists. Undo takes it back.':
    'O abre "Escribirlo con IA", escribe lo que quieres en "¿Qué debería cambiar?", presiona Sugerir cambios y revisa lo que lista. Deshacer lo revierte.',
  'Press Save target at the top, or Ctrl+S. Nothing changes before that; "Not saved" beside the button tells you.':
    'Presiona Guardar objetivo arriba, o Ctrl+S. Nada cambia antes de eso; "Sin guardar" junto al botón te lo indica.',
  'To pause a target, press Pause beside it in the list; paused ones wait under "Paused" with their settings kept, and Resume brings one back. Each target shows how many of its jobs wait in your lists. "Delete this target" is at the bottom of the open target. To start a new one, press Add, describe it, press Suggest search settings, and save. With no model, or to use an AI chat of your own, press Copy the prompt, paste it there, paste its answer back and press Use this answer.':
    'Para pausar un objetivo, presiona Pausar junto a él en la lista; los pausados esperan bajo "En pausa" con sus ajustes guardados, y Reanudar lo trae de vuelta. Cada objetivo muestra cuántos de sus empleos esperan en tus listas. "Eliminar este objetivo" está al final del objetivo abierto. Para empezar uno nuevo, presiona Agregar, descríbelo, presiona Sugerir ajustes de búsqueda y guarda. Sin modelo, o para usar un chat de IA propio, presiona Copiar el prompt, pégalo ahí, pega su respuesta de vuelta y presiona Usar esta respuesta.',
  'Add something new to your CV with AI: paste a few lines about a course or a project, answer one question, and check the result.':
    'Agrega algo nuevo a tu CV con IA: pega unas líneas sobre un curso o un proyecto, responde una pregunta y revisa el resultado.',
  'Only what you gave it was added, your other entries are unchanged, and your email and phone are still right. Press Undo changes if you were only trying it.':
    'Solo se agregó lo que le diste, tus otras entradas no cambiaron, y tu email y tu teléfono siguen bien. Presiona Deshacer cambios si solo estabas probando.',
  'Open Your CV': 'Abrir Tu CV',
  'Open Your CV. The chat is on the left and your profile on the right; on a narrow screen the Profile and Chat buttons switch between them.':
    'Abre Tu CV. El chat está a la izquierda y tu perfil a la derecha; en una pantalla angosta los botones Perfil y Chat cambian entre los dos.',
  'Add what you have in the message box: Add a file for a PDF, Add a link for a page, or paste. A pasted link or a long pasted text becomes an attachment that shows how much was read, or what went wrong. You can also drop files on the chat.':
    'Agrega lo que tengas en el cuadro de mensaje: Agregar un archivo para un PDF, Agregar un enlace para una página, o pega. Un enlace pegado o un texto largo pegado se convierte en un adjunto que muestra cuánto se leyó, o qué salió mal. También puedes soltar archivos sobre el chat.',
  'Write a message or just press the arrow (Enter sends, Shift+Enter starts a new line). The assistant answers in the chat and the profile beside it changes. The top of the chat names the model that answers.':
    'Escribe un mensaje o solo presiona la flecha (Enter envía, Shift+Enter empieza una línea nueva). El asistente responde en el chat y el perfil de al lado cambia. La parte de arriba del chat nombra el modelo que responde.',
  'Answer its questions one at a time, or write "skip". You can also ask for changes, such as "add my new job at…".':
    'Responde sus preguntas de a una, o escribe "omitir". También puedes pedir cambios, como "agrega mi nuevo empleo en…".',
  'In the profile, click a job or study to open it and correct any field by hand. + Add starts a new one and × removes one.':
    'En el perfil, haz clic en un empleo o estudio para abrirlo y corregir cualquier campo a mano. + Agregar empieza uno nuevo y × quita uno.',
  'Press Save profile. Nothing replaces your CV before that, and Undo changes goes back to what was saved.':
    'Presiona Guardar perfil. Nada reemplaza tu CV antes de eso, y Deshacer cambios vuelve a lo que estaba guardado.',
  'To set up a job search from here, tell it what you are looking for ("I am looking for…"). It shows the search under its answer; press Save this job search, then review it in Target jobs.':
    'Para armar una búsqueda de empleo desde aquí, dile qué estás buscando ("Estoy buscando…"). Muestra la búsqueda debajo de su respuesta; presiona Guardar esta búsqueda de empleo y luego revísala en Empleos objetivo.',
  'The app reads PDFs, links and text itself, and what you add is not kept. By default the AI never sees your email, phone or links: the app takes them out and fills those fields itself, and pictures cannot be used. Settings, Privacy changes that. A scanned PDF has no text to read: add its pages as pictures or paste the text. "Upload a JSON file instead", at the bottom of the profile, is still there for a ready-made file.':
    'La app lee los PDF, los enlaces y el texto por sí misma, y lo que agregas no se conserva. Por defecto la IA nunca ve tu email, tu teléfono ni tus enlaces: la app los quita y completa esos campos ella misma, y no se pueden usar imágenes. Configuración, Privacidad cambia eso. Un PDF escaneado no tiene texto para leer: agrega sus páginas como imágenes o pega el texto. "Subir un archivo JSON en su lugar", al final del perfil, sigue ahí para un archivo ya armado.',
  'Check your models and job boards.': 'Revisa tus modelos y portales de empleo.',
  'Both models answer when you press Test, and the boards you want are ticked.':
    'Los dos modelos responden cuando presionas Probar, y los portales que quieres están marcados.',
  'Open Settings': 'Abrir Configuración',
  'Open Settings.': 'Abre Configuración.',
  'Under the models, choose the everyday model (rates jobs, reads forms) and the writing model (CVs, letters, open answers, the Your CV chat). Test checks that one answers.':
    'En los modelos, elige el modelo de uso diario (califica empleos, lee formularios) y el modelo de redacción (CV, cartas, respuestas abiertas, el chat de Tu CV). Probar comprueba que uno responde.',
  'Tick the job boards to search.': 'Marca los portales de empleo donde buscar.',
  'Press Save at the end of that section. Each section of Settings saves by itself.':
    'Presiona Guardar al final de esa sección. Cada sección de Configuración se guarda por separado.',
  'If searches take too long, lower "Search words per board, per search". If you want older jobs, raise "Only jobs from the last (hours)". With a Claude plan and no API key, press Add a model, then "Claude Code (your Claude plan)". Test also tells you whether a model reads pictures. Privacy decides whether the profile builder may show the AI your contact details. Appearance sets how much glass, light and motion the app shows: choose "Plain" if it feels slow.':
    'Si las búsquedas tardan demasiado, baja "Palabras de búsqueda por portal, por búsqueda". Si quieres empleos más viejos, sube "Solo empleos de las últimas (horas)". Con un plan de Claude y sin clave de API, presiona Agregar un modelo y luego "Claude Code (tu plan de Claude)". Probar también te dice si un modelo lee imágenes. Privacidad decide si el creador de perfil puede mostrarle a la IA tus datos de contacto. Apariencia define cuánto vidrio, luz y movimiento muestra la app: elige "Simple" si se siente lenta.',
  'Read your saved form answers once and correct any that are wrong.':
    'Lee una vez tus respuestas de formularios guardadas y corrige las que estén mal.',
  'Every answer is true. Claude filled in several from your CV.':
    'Todas las respuestas son verdaderas. Claude completó varias a partir de tu CV.',
  'Open Form answers': 'Abrir Respuestas de formularios',
  'Open Form answers in the side menu.': 'Abre Respuestas de formularios en el menú lateral.',
  'Under Your details, fill in pay (per month), when you can start, and the countries where you can work without a visa. Each group shows how many of its answers are filled in.':
    'En Tus datos, completa el sueldo (por mes), cuándo puedes empezar y los países donde puedes trabajar sin visa. Cada grupo muestra cuántas de sus respuestas están completas.',
  'Open Suggested questions and answer the ones you can. Under Your questions, use Add a question for others, such as DNI.':
    'Abre Preguntas sugeridas y responde las que puedas. En Tus preguntas, usa Agregar una pregunta para otras, como el DNI.',
  'Press Save answers at the top (or Ctrl+S). "Not saved" beside it means there are changes to save.':
    'Presiona Guardar arriba (o Ctrl+S). "Sin guardar" al lado significa que hay cambios por guardar.',
  'Permit and visa questions are answered from your countries: a country that is not on the list gets "No".':
    'Las preguntas sobre permisos y visas se responden según tus países: un país que no está en la lista recibe "No".',
  'A real search': 'Una búsqueda real',
  'About half an hour, mostly waiting. A browser window opens by itself; leave it alone.':
    'Una media hora, casi toda de espera. Se abre sola una ventana del navegador; no la toques.',
  'Press Search for new jobs and wait until it finishes.': 'Presiona Buscar empleos nuevos y espera hasta que termine.',
  'Every board shows a result, and new jobs appear in Matches.':
    'Cada portal muestra un resultado, y aparecen empleos nuevos en Coincidencias.',
  'Open Search': 'Abrir Búsqueda',
  'Open Search, and choose one target or leave All active targets.':
    'Abre Búsqueda, y elige un objetivo o deja Todos los objetivos activos.',
  'Press Search for new jobs. You can leave the page; the search goes on while the app is running.':
    'Presiona Buscar empleos nuevos. Puedes salir de la página; la búsqueda sigue mientras la app esté funcionando.',
  'Leave the browser window that opens alone. Some boards are read through it.':
    'No toques la ventana del navegador que se abre. Algunos portales se leen a través de ella.',
  'When it finishes, look at each board’s result, then open Matches.':
    'Cuando termine, mira el resultado de cada portal y luego abre Coincidencias.',
  'The side menu shows how the search is going on every page, and a message tells you when it ends. Under More options, Rate saved jobs scores what you already have without asking the boards (use it after changing a target), and Replace the ratings asks your model to rate your best jobs again (use it after changing your model or your CV).':
    'El menú lateral muestra cómo va la búsqueda en todas las páginas, y un mensaje te avisa cuando termina. En Más opciones, Calificar empleos guardados puntúa lo que ya tienes sin consultar a los portales (úsalo después de cambiar un objetivo), y Reemplazar las calificaciones le pide a tu modelo que califique de nuevo tus mejores empleos (úsalo después de cambiar tu modelo o tu CV).',
  'Check that no job in Matches needs you in a city you did not choose.':
    'Comprueba que ningún empleo de Coincidencias te pida estar en una ciudad que no elegiste.',
  'Every job is remote, in one of your cities, or marked as needing a move abroad. If one is not, note its title here.':
    'Cada empleo es remoto, está en una de tus ciudades, o está marcado como que requiere mudarse al exterior. Si alguno no, anota su título aquí.',
  'Open Matches and look at the place under each title.': 'Abre Coincidencias y mira el lugar debajo de cada título.',
  'If it names a city other than yours, open the job and look for "remote" in the description.':
    'Si nombra una ciudad que no es la tuya, abre el empleo y busca "remote" o "remoto" en la descripción.',
  'To add a city where you would go to an office, open Target jobs, press Edit, and add it under "Cities for office jobs".':
    'Para agregar una ciudad donde irías a una oficina, abre Empleos objetivo, presiona Editar y agrégala en "Ciudades para empleos presenciales".',
  'Jobs listed in another city of your country stay only if they say they are remote. Office days there, or having to live there, rule them out.':
    'Los empleos publicados en otra ciudad de tu país se quedan solo si dicen que son remotos. Los días de oficina allí, o tener que vivir allí, los descartan.',
  'Find jobs marked "Requires moving" or "May require living there" in Matches.':
    'Busca en Coincidencias empleos marcados "Requiere mudarse" o "Puede exigir vivir allí".',
  'They are in Europe or Brazil, score 75 or more, and need only Spanish or English. There may be none on some days.':
    'Están en Europa o Brasil, tienen 75 puntos o más, y solo piden español o inglés. Algunos días puede no haber ninguno.',
  'Open Matches and look for the tags. "Requires moving" is an office job abroad. "May require living there" is a remote job for people in that region.':
    'Abre Coincidencias y busca las etiquetas. "Requiere mudarse" es un empleo presencial en el exterior. "Puede exigir vivir allí" es un empleo remoto para personas de esa región.',
  'Open the job and read whether the company helps with moving or asks for local experience.':
    'Abre el empleo y lee si la empresa ayuda con la mudanza o pide experiencia local.',
  'If you want to keep one, press Interested.': 'Si quieres conservar uno, presiona Interesa.',
  'To stop seeing them, open Target jobs, press Edit, and remove Europe or Brazil from the regions.':
    'Para dejar de verlos, abre Empleos objetivo, presiona Editar y quita Europe o Brazil de las regiones.',
  'Below 75 points they go to Archived by themselves, unless you marked, rated or noted them. Cover letters for office jobs abroad say that you would relocate.':
    'Por debajo de 75 puntos pasan solos a Archivado, salvo que los hayas marcado, calificado o anotado. Las cartas de presentación para empleos presenciales en el exterior dicen que te mudarías.',
  'If you are an EU citizen, have the AI write a cover letter for a job in Europe. If not, skip this.':
    'Si eres ciudadano de la UE, haz que la IA escriba una carta de presentación para un empleo en Europa. Si no, omite este paso.',
  'It says you are an EU citizen and need no visa, and does not say you live in Europe.':
    'Dice que eres ciudadano de la UE y no necesitas visa, y no dice que vives en Europa.',
  'Check that Form answers has your country under "EU citizenship", such as Italian or Spanish.':
    'Comprueba que Respuestas de formularios tenga tu país en "Ciudadanía de la UE", por ejemplo Italian o Spanish.',
  'Open a European job in Matches, go down to "Apply", choose Cover letter only, and press Write with API.':
    'Abre un empleo europeo en Coincidencias, baja hasta "Postularse", elige Solo la carta de presentación y presiona Escribir con la API.',
  'CVs get it too, under your name. Applications outside Europe never mention it.':
    'Los CV también lo llevan, debajo de tu nombre. Las postulaciones fuera de Europa nunca lo mencionan.',
  'Once you have rated 10 jobs you like and 10 you do not, let the app learn from them.':
    'Cuando hayas calificado 10 empleos que te gustan y 10 que no, deja que la app aprenda de ellos.',
  'The jobs you would take move up. Skip this until you have enough ratings.':
    'Los empleos que aceptarías suben. Omite esto hasta tener suficientes calificaciones.',
  'Open Stats': 'Abrir Estadísticas',
  'Mark at least 10 jobs as Good match (or Interested, or Applied) and 10 as Poor match (or Skipped).':
    'Marca al menos 10 empleos como Buena coincidencia (o Interesa, o Postulado) y 10 como Mala coincidencia (o Descartado).',
  'Open Stats, go to Learning, and press Learn from my ratings.':
    'Abre Estadísticas, ve a Aprendizaje y presiona Aprender de mis calificaciones.',
  'Look at Matches: the order follows what you liked.': 'Mira Coincidencias: el orden sigue lo que te gustó.',
  'Back to the default weights undoes it. The Boards and Search words views show what brings jobs you like; under Search words, choose "Candidates to drop" to see the words that are not worth a search.':
    'Volver a los pesos predeterminados lo deshace. Las vistas Portales y Palabras de búsqueda muestran qué trae empleos que te gustan; en Palabras de búsqueda, elige "Candidatas a quitar" para ver las palabras que no valen una búsqueda.',
  Telegram: 'Telegram',
  'On your phone, with the app running on the computer.': 'En tu celular, con la app funcionando en la computadora.',
  'Send yourself a digest, the Telegram message with your best new jobs. Run this in the backend folder.':
    'Envíate un resumen, el mensaje de Telegram con tus mejores empleos nuevos. Ejecuta esto en la carpeta backend.',
  'A title with the date, up to 5 jobs, and a last message with how many more are waiting.':
    'Un título con la fecha, hasta 5 empleos, y un último mensaje con cuántos más esperan.',
  'The daily search sends this by itself. To get one now, open a terminal in the backend folder and run the command.':
    'La búsqueda diaria lo envía sola. Para recibir uno ahora, abre una terminal en la carpeta backend y ejecuta el comando.',
  'Read the jobs on your phone: each one is its own message with its score and how to apply.':
    'Lee los empleos en tu celular: cada uno es un mensaje aparte con su puntaje y cómo postularse.',
  'Use the buttons below each job: Prepare application, Skip, or Open posting.':
    'Usa los botones debajo de cada empleo: Prepare application, Skip u Open posting.',
  'A job is sent only once. In Settings, "Most jobs per digest" and "Lowest score to include" change what arrives.':
    'Un empleo se envía una sola vez. En Configuración, "Máximo de empleos por resumen" y "Puntaje mínimo para incluir" cambian lo que llega.',
  'Press Skip on one job, then "Skipped. Undo".': 'Presiona Skip en un empleo, luego "Skipped. Undo".',
  'The buttons change each time, and the job ends up not skipped.':
    'Los botones cambian cada vez, y el empleo termina sin descartar.',
  'Press Skip below a job you do not want.': 'Presiona Skip debajo de un empleo que no quieras.',
  'Changed your mind? Press "Skipped. Undo" on the same message.':
    '¿Cambiaste de idea? Presiona "Skipped. Undo" en el mismo mensaje.',
  'It is the same as Skipped in Matches, and counts as a "no" when the app learns from you.':
    'Es lo mismo que Descartado en Coincidencias, y cuenta como un "no" cuando la app aprende de ti.',
  'Press Prepare application on two jobs, one right after the other.':
    'Presiona Prepare application en dos empleos, uno justo después del otro.',
  'A pinned message shows what is being written and what waits. It disappears when both are done.':
    'Un mensaje fijado muestra qué se está escribiendo y qué espera. Desaparece cuando los dos están listos.',
  'Press Prepare application below a job.': 'Presiona Prepare application debajo de un empleo.',
  'Press it on more jobs if you like. They are written one at a time.':
    'Presiónalo en más empleos si quieres. Se escriben de a uno.',
  'Follow the pinned message at the top of the chat.': 'Sigue el mensaje fijado en la parte de arriba del chat.',
  'The app must be running on the computer. If you close it halfway, it goes on when you start it again.':
    'La app tiene que estar funcionando en la computadora. Si la cierras a la mitad, continúa cuando la inicies otra vez.',
  'Open the CV and the cover letter PDFs that arrive.': 'Abre los PDF del CV y de la carta de presentación que llegan.',
  'They look professional and fit the job.': 'Se ven profesionales y se ajustan al empleo.',
  'Wait for the two PDFs in the chat.': 'Espera los dos PDF en el chat.',
  'Open each one and read it.': 'Abre cada uno y léelo.',
  'Then use Approve, Redo or Change… below them.': 'Luego usa Approve, Redo o Change… debajo de ellos.',
  'They are also saved with the job in Matches, and the extension can attach them to a form.':
    'También quedan guardados con el empleo en Coincidencias, y la extensión puede adjuntarlos a un formulario.',
  'Press Change…, pick another language, and wait for the new version.':
    'Presiona Change…, elige otro idioma y espera la nueva versión.',
  'New PDFs arrive in that language.': 'Llegan PDF nuevos en ese idioma.',
  'Press Change… below the PDFs.': 'Presiona Change… debajo de los PDF.',
  'Pick In Spanish, In English, or one of your targets to stress that kind of experience.':
    'Elige In Spanish, In English, o uno de tus objetivos para destacar ese tipo de experiencia.',
  'Wait for the new PDFs. ‹ Back leaves everything as it was.': 'Espera los PDF nuevos. ‹ Back deja todo como estaba.',
  'Redo writes them again with the same language and focus.':
    'Redo los escribe de nuevo con el mismo idioma y enfoque.',
  'Press Approve.': 'Presiona Approve.',
  'It shows where to apply. Nothing is sent to the company. Press "I sent it" only if you really applied.':
    'Muestra dónde postularse. No se le envía nada a la empresa. Presiona "I sent it" solo si de verdad te postulaste.',
  'Press Approve when you like both PDFs.': 'Presiona Approve cuando te gusten los dos PDF.',
  'Press "Open where to apply" and apply there yourself.': 'Presiona "Open where to apply" y postúlate ahí tú mismo.',
  'Come back and press "I sent it".': 'Vuelve y presiona "I sent it".',
  '"I sent it" marks the job as applied and remembers which CV and letter you used.':
    '"I sent it" marca el empleo como postulado y recuerda qué CV y qué carta usaste.',
  'Extension: practice forms': 'Extensión: formularios de práctica',
  'In Firefox. Open about:debugging#/runtime/this-firefox, press "Load Temporary Add-on…" and pick extension/manifest.json. Firefox forgets it when it closes.':
    'En Firefox. Abre about:debugging#/runtime/this-firefox, presiona "Load Temporary Add-on…" y elige extension/manifest.json. Firefox la olvida cuando se cierra.',
  'Press the extension button.': 'Presiona el botón de la extensión.',
  'It says "Connected to the app." Reload it first if you loaded it before today.':
    'Dice "Connected to the app." Recárgala primero si la cargaste antes de hoy.',
  'Open about:debugging#/runtime/this-firefox in Firefox.': 'Abre about:debugging#/runtime/this-firefox en Firefox.',
  'First time: press "Load Temporary Add-on…" and pick extension/manifest.json. After an update: press Reload on Job matches.':
    'La primera vez: presiona "Load Temporary Add-on…" y elige extension/manifest.json. Después de una actualización: presiona Reload en Job matches.',
  'Press the puzzle icon in the toolbar, then Job matches.':
    'Presiona el ícono de rompecabezas en la barra de herramientas, luego Job matches.',
  'If it says the app is not running, start the app. Once the extension is signed, it stays installed and you skip this.':
    'Si dice que la app no está funcionando, inicia la app. Cuando la extensión esté firmada, queda instalada y te saltas esto.',
  'On the Spanish practice form, press Alt+Shift+F.': 'En el formulario de práctica en español, presiona Alt+Shift+F.',
  'Your DNI is filled and orange. Pay is a monthly amount in pesos.':
    'Tu DNI está completo y en naranja. El sueldo es un monto mensual en pesos.',
  'Open the Spanish form': 'Abrir el formulario en español',
  'Open the form.': 'Abre el formulario.',
  'Press Alt+Shift+F, or press the extension button and Fill in this form.':
    'Presiona Alt+Shift+F, o presiona el botón de la extensión y Fill in this form.',
  'Read the panel at the bottom right.': 'Lee el panel de abajo a la derecha.',
  'Green is from your details. Orange needs a check. Red is left for you. Press a name in the panel to jump to that field.':
    'Verde viene de tus datos. Naranja necesita una revisión. Rojo queda para ti. Presiona un nombre en el panel para saltar a ese campo.',
  'On the English practice form, pick a job in the extension and press Fill in this form.':
    'En el formulario de práctica en inglés, elige un empleo en la extensión y presiona Fill in this form.',
  'Green and orange fields are right, and red ones say why they were left to you.':
    'Los campos verdes y naranjas están bien, y los rojos dicen por qué quedaron para ti.',
  'Open the English form': 'Abrir el formulario en inglés',
  'Under "For this job", choose a job. The list has jobs marked Interested, and jobs with a CV or letter already written.':
    'En "For this job", elige un empleo. La lista tiene los empleos marcados Interesa, y los que ya tienen un CV o una carta escritos.',
  'Press Fill in this form.': 'Presiona Fill in this form.',
  'Choosing the job is what lets it use that job’s cover letter, write drafts and attach your CV.':
    'Elegir el empleo es lo que le permite usar la carta de presentación de ese empleo, escribir borradores y adjuntar tu CV.',
  'Have the AI answer the open questions on the English form.':
    'Haz que la IA responda las preguntas abiertas del formulario en inglés.',
  'Questions such as "Why do you want to work here?" get short answers that are true and sound like you.':
    'Preguntas como "Why do you want to work here?" reciben respuestas cortas que son verdaderas y suenan como tú.',
  'Fill in the form with a job chosen.': 'Completa el formulario con un empleo elegido.',
  'Press Write drafts in the panel. It can take a minute.':
    'Presiona Write drafts en el panel. Puede tardar un minuto.',
  'Read and edit each answer in the form.': 'Lee y edita cada respuesta en el formulario.',
  'Some companies forbid AI answers. If the page says so, the panel warns you first.':
    'Algunas empresas prohíben las respuestas hechas con IA. Si la página lo dice, el panel te avisa antes.',
  'Fill in the tricky form, without choosing a job.': 'Completa el formulario difícil, sin elegir un empleo.',
  '"Needs you" lists only Username and LinkedIn. City is picked from its list, guesses have a dashed outline and a ⚠, and nothing is submitted.':
    '"Needs you" lista solo Username y LinkedIn. City se elige de su lista, las suposiciones tienen un borde punteado y un ⚠, y no se envía nada.',
  'Open the tricky form': 'Abrir el formulario difícil',
  'Open the form and press Alt+Shift+F.': 'Abre el formulario y presiona Alt+Shift+F.',
  'Look at "⚠ Not sure about these": the app guessed, and says what it thinks each field asks for.':
    'Mira "⚠ Not sure about these": la app hizo una suposición, y dice qué cree que pide cada campo.',
  'Use Copy next to a value that the page refused, and paste it yourself.':
    'Usa Copy junto a un valor que la página rechazó, y pégalo tú mismo.',
  'If you correct a guess and the panel shows "Save this answer", press it: next time that question gets your answer.':
    'Si corriges una suposición y el panel muestra "Save this answer", presiónalo: la próxima vez esa pregunta recibe tu respuesta.',
  'Change one field by hand, then press Fill again.': 'Cambia un campo a mano, luego presiona Fill again.',
  'What you wrote stays.': 'Lo que escribiste se queda.',
  'Type something different in a filled field.': 'Escribe algo distinto en un campo completado.',
  'Press Fill again in the panel.': 'Presiona Fill again en el panel.',
  'Use Fill again whenever a page shows new fields after you answer something.':
    'Usa Fill again cada vez que una página muestre campos nuevos después de que respondes algo.',
  'Click into the box under "Level", press "Answer one field…" in the panel, and give it the question "What is your English level?".':
    'Haz clic dentro del cuadro bajo "Level", presiona "Answer one field…" en el panel y dale la pregunta "What is your English level?".',
  'The box gets your English level. With an empty question it asks you for one, and it never fills in Password.':
    'El cuadro recibe tu nivel de inglés. Con una pregunta vacía te pide una, y nunca completa Password.',
  'Fill in the form first, so the panel is open.': 'Primero completa el formulario, para que el panel esté abierto.',
  'Click into the answer box on the page, the one the extension got wrong or left empty.':
    'Haz clic dentro del cuadro de respuesta en la página, el que la extensión completó mal o dejó vacío.',
  'Press "Answer one field…" at the bottom of the panel.': 'Presiona "Answer one field…" al final del panel.',
  'Paste or type the question as you read it, for example "What is your English level?", and press Answer it.':
    'Pega o escribe la pregunta tal como la lees, por ejemplo "What is your English level?", y presiona Answer it.',
  'It answers from your details and saved answers first. If they do not cover the question, the AI writes an answer from your CV; that needs a job chosen in the extension. What was in the field is replaced. While the box is open, clicking into another field moves it to that field and keeps what you typed. Passwords and personal questions are still left to you.':
    'Primero responde con tus datos y tus respuestas guardadas. Si no cubren la pregunta, la IA escribe una respuesta a partir de tu CV; eso necesita un empleo elegido en la extensión. Lo que había en el campo se reemplaza. Mientras el cuadro está abierto, hacer clic en otro campo lo pasa a ese campo y conserva lo que escribiste. Las contraseñas y las preguntas personales siguen quedando para ti.',
  'Fill in the form about past jobs, then correct its dates and rewrite its text.':
    'Completa el formulario sobre empleos anteriores, luego corrige sus fechas y reescribe su texto.',
  'Company, dates and lists fill in from your CV. The text that was already there changes only when you press Rewrite.':
    'La empresa, las fechas y las listas se completan desde tu CV. El texto que ya estaba cambia solo cuando presionas Rewrite.',
  'Open the past jobs form': 'Abrir el formulario de empleos anteriores',
  'Open the form, choose a job in the extension and press Alt+Shift+F. Wait until the panel says how many fields it filled in.':
    'Abre el formulario, elige un empleo en la extensión y presiona Alt+Shift+F. Espera hasta que el panel diga cuántos campos completó.',
  '"Different from your CV" lists dates on the page that do not match your CV. Press Use my CV’s dates to correct them.':
    '"Different from your CV" lista fechas de la página que no coinciden con tu CV. Presiona Use my CV’s dates para corregirlas.',
  '"Already written here" lists texts that were there before, often from the site’s own CV import. Press Rewrite for new ones, in the language of the form and within its limit.':
    '"Already written here" lista textos que ya estaban, a menudo de la importación de CV del propio sitio. Presiona Rewrite para tener nuevos, en el idioma del formulario y dentro de su límite.',
  'To steer one answer, press "Change it…" under it, say what you want ("talk about my other project instead", "shorter", "more about SQL") and press Write it again.':
    'Para orientar una respuesta, presiona "Change it…" debajo de ella, di lo que quieres ("habla de mi otro proyecto", "más corto", "más sobre SQL") y presiona Write it again.',
  'Press Write drafts for the descriptions that are still empty.':
    'Presiona Write drafts para las descripciones que siguen vacías.',
  'If a site offers to import your CV, you can skip that and fill in the form by hand: imports often get dates wrong and shorten your text.':
    'Si un sitio ofrece importar tu CV, puedes saltarte eso y completar el formulario a mano: las importaciones suelen equivocarse con las fechas y acortar tu texto.',
  'Extension: real sites': 'Extensión: sitios reales',
  'In Firefox, with your own accounts.': 'En Firefox, con tus propias cuentas.',
  'Open a search from the Launch pad and scroll through the results.':
    'Abre una búsqueda desde Accesos rápidos y recorre los resultados.',
  'Jobs get a badge such as "New" or "Saved" with a score, and the new ones appear in Matches.':
    'Los empleos reciben una insignia como "New" o "Saved" con un puntaje, y los nuevos aparecen en Coincidencias.',
  'Open Launch pad': 'Abrir Accesos rápidos',
  'Open the Launch pad and press a search, or press Alt+Shift+N for the next one.':
    'Abre Accesos rápidos y presiona una búsqueda, o presiona Alt+Shift+N para la siguiente.',
  'Scroll through the results as you normally would.': 'Recorre los resultados como lo harías normalmente.',
  'Click a job to open it, so its full description is saved too.':
    'Haz clic en un empleo para abrirlo, así también se guarda su descripción completa.',
  'Badges: "New" was just saved, "Saved" was already in the app, "Not a match" was dropped by your targets. The number is the score.':
    'Insignias: "New" se acaba de guardar, "Saved" ya estaba en la app, "Not a match" fue descartado por tus objetivos. El número es el puntaje.',
  'On a results page, press Alt+Shift+A and keep your hands off.':
    'En una página de resultados, presiona Alt+Shift+A y no toques nada.',
  'It opens each new job, then goes to the next page. Any key or click pauses it.':
    'Abre cada empleo nuevo, luego pasa a la página siguiente. Cualquier tecla o clic lo pone en pausa.',
  'Open a page of results on LinkedIn or Indeed.': 'Abre una página de resultados en LinkedIn o Indeed.',
  'Press Alt+Shift+A. A banner shows which job it is reading.':
    'Presiona Alt+Shift+A. Un cartel muestra qué empleo está leyendo.',
  'Press any key or click to pause. Press Alt+Shift+A to go on.':
    'Presiona cualquier tecla o haz clic para pausar. Presiona Alt+Shift+A para continuar.',
  'Alt+Shift+P goes to the next page. Tick "When a search ends, open the next one" in the extension to go through the whole list.':
    'Alt+Shift+P pasa a la página siguiente. Marca "When a search ends, open the next one" en la extensión para recorrer toda la lista.',
  'One real application': 'Una postulación real',
  'In Firefox, with a job you really want. Nothing is sent until you press the company’s own button.':
    'En Firefox, con un empleo que quieras de verdad. No se envía nada hasta que presiones el botón de la propia empresa.',
  'Choose a job that says "On the company’s site" and mark it Interested.':
    'Elige un empleo que diga "En el sitio de la empresa" y márcalo Interesa.',
  'It stays marked. This is what puts the job in the extension’s list.':
    'Queda marcado. Esto es lo que pone el empleo en la lista de la extensión.',
  'Open Matches and press jobs until "Apply" says "On the company’s site".':
    'Abre Coincidencias y presiona empleos hasta que "Postularse" diga "En el sitio de la empresa".',
  'Press Interested.': 'Presiona Interesa.',
  'Jobs that apply inside LinkedIn (Easy Apply) use LinkedIn’s own window, not a company form.':
    'Los empleos en los que te postulas dentro de LinkedIn (Easy Apply) usan la ventana propia de LinkedIn, no un formulario de la empresa.',
  'Have the AI write your CV and cover letter for that job, and read both.':
    'Haz que la IA escriba tu CV y tu carta de presentación para ese empleo, y lee los dos.',
  'Everything in them is true, and they are in the language of the posting.':
    'Todo lo que dicen es verdad, y están en el idioma del aviso.',
  'In the same job, go down to "Apply", choose "Resume and cover letter" and press Write with API.':
    'En el mismo empleo, baja hasta "Postularse", elige "CV y carta de presentación" y presiona Escribir con la API.',
  'Read both drafts. If something is off, write them again or correct it in the form later.':
    'Lee los dos borradores. Si algo no está bien, escríbelos de nuevo o corrígelo después en el formulario.',
  'From the phone: Prepare application in Telegram does the same.':
    'Desde el celular: Prepare application en Telegram hace lo mismo.',
  'Open the posting and press its Apply button to reach the company’s form.':
    'Abre el aviso y presiona su botón Apply para llegar al formulario de la empresa.',
  'The form opens in its own tab. Sign in or create an account yourself if it asks.':
    'El formulario se abre en su propia pestaña. Inicia sesión o crea una cuenta tú mismo si lo pide.',
  'Press "Open the posting" or "Open the form".': 'Presiona "Abrir el aviso" o "Abrir el formulario".',
  'On LinkedIn, press Apply. The company’s site opens.': 'En LinkedIn, presiona Apply. Se abre el sitio de la empresa.',
  'If the form sits inside another site’s page, the extension offers "Open the form in its own tab".':
    'Si el formulario está dentro de la página de otro sitio, la extensión ofrece "Open the form in its own tab".',
  'Press the extension button, choose the job, and press Fill in this form.':
    'Presiona el botón de la extensión, elige el empleo y presiona Fill in this form.',
  'Most fields fill in. "Needs you" has only things the app could not know.':
    'La mayoría de los campos se completan. "Needs you" tiene solo cosas que la app no podía saber.',
  'Press the extension button and check that the right job is chosen.':
    'Presiona el botón de la extensión y comprueba que esté elegido el empleo correcto.',
  'Press Fill in this form. The first time, it takes a few seconds while the model reads unclear fields.':
    'Presiona Fill in this form. La primera vez tarda unos segundos mientras el modelo lee los campos poco claros.',
  'It never presses the form’s own buttons and never ticks boxes such as terms and conditions.':
    'Nunca presiona los botones del propio formulario y nunca marca casillas como la de términos y condiciones.',
  'Check every orange and ⚠ field, above all pay, visas, and dropdowns.':
    'Revisa cada campo naranja y con ⚠, sobre todo sueldo, visas y listas desplegables.',
  'The answers are right. Note here any that are wrong, with the exact question.':
    'Las respuestas son correctas. Anota aquí las que estén mal, con la pregunta exacta.',
  'Go through "⚠ Not sure about these" and "Check these" in the panel, pressing each name to jump to it.':
    'Recorre "⚠ Not sure about these" y "Check these" en el panel, presionando cada nombre para saltar a él.',
  'Correct what is wrong directly in the form.': 'Corrige lo que esté mal directamente en el formulario.',
  'Answer what is under "Needs you", and press "Save this answer" on the ones that will come up again.':
    'Responde lo que está bajo "Needs you", y presiona "Save this answer" en las que volverán a aparecer.',
  'If a field was read wrongly or not at all, click into it, press "Answer one field…" in the panel and paste its question.':
    'Si un campo se leyó mal o no se leyó, haz clic dentro de él, presiona "Answer one field…" en el panel y pega su pregunta.',
  'Pay counts as monthly, and in your own currency, gross, when a form from your country names none.':
    'El sueldo se toma como mensual, y en bruto en tu moneda cuando un formulario de tu país no nombra ninguna.',
  'If the form asks open questions, such as "Why do you want to work here?", have the AI answer them.':
    'Si el formulario hace preguntas abiertas, como "¿Por qué quieres trabajar aquí?", haz que la IA las responda.',
  'The answers are true and sound like you.': 'Las respuestas son verdaderas y suenan como tú.',
  'Press Write drafts in the panel.': 'Presiona Write drafts en el panel.',
  'Read each answer and make it yours.': 'Lee cada respuesta y hazla tuya.',
  'They use only your CV, your cover letter and the posting. If your CV does not answer a question, it is left to you.':
    'Usan solo tu CV, tu carta de presentación y el aviso. Si tu CV no responde una pregunta, queda para ti.',
  'Press Attach CV, and Attach cover letter if it is offered.':
    'Presiona Attach CV, y Attach cover letter si se ofrece.',
  'The form shows the files. If it fills fields from your CV, check that they are still right.':
    'El formulario muestra los archivos. Si completa campos a partir de tu CV, comprueba que sigan bien.',
  'Press Attach CV in the panel.': 'Presiona Attach CV en el panel.',
  'Press Attach cover letter if it is there.': 'Presiona Attach cover letter si está ahí.',
  'Check that the form shows both file names.': 'Comprueba que el formulario muestre los nombres de los dos archivos.',
  'The buttons appear only when the form has a place for the file and you chose a job.':
    'Los botones aparecen solo cuando el formulario tiene un lugar para el archivo y elegiste un empleo.',
  'If the form has more pages, go to the next one and press Alt+Shift+F.':
    'Si el formulario tiene más páginas, pasa a la siguiente y presiona Alt+Shift+F.',
  'It fills each page in turn.': 'Completa cada página, una tras otra.',
  'Press the form’s own Next button.': 'Presiona el botón Siguiente del propio formulario.',
  'When the new page shows, press Alt+Shift+F.': 'Cuando aparezca la página nueva, presiona Alt+Shift+F.',
  'Going back is safe: fields that have something in them are never changed.':
    'Volver atrás es seguro: los campos que ya tienen algo nunca se cambian.',
  'Read it all once more and send it yourself. Then press I sent it in the extension.':
    'Léelo todo una vez más y envíalo tú mismo. Luego presiona I sent it en la extensión.',
  'The job appears in the Applied list of Matches, marked "Applied today".':
    'El empleo aparece en la lista Postulado de Coincidencias, marcado "Postulado hoy".',
  'Open the Applied list': 'Abrir la lista Postulado',
  'Read the whole form.': 'Lee todo el formulario.',
  'Press the company’s own Send or Apply button.': 'Presiona el botón de enviar o postularse de la propia empresa.',
  'Press the extension button, then I sent it.': 'Presiona el botón de la extensión, luego I sent it.',
  'If you sent it somewhere else, mark the job Applied in Matches instead.':
    'Si lo enviaste por otro lado, marca el empleo como Postulado en Coincidencias.',
  'Change the stage of an application, then change it back.':
    'Cambia la etapa de una postulación, luego vuelve a dejarla como estaba.',
  'The new stage shows beside the job in the list, and is still there after you reload the page.':
    'La nueva etapa se muestra junto al empleo en la lista, y sigue ahí después de recargar la página.',
  'In Matches, open the Applied list. Each job shows how long you have been waiting, or the stage it reached.':
    'En Coincidencias, abre la lista Postulado. Cada empleo muestra cuánto llevas esperando, o la etapa a la que llegó.',
  'When a company answers, open the job, go down to step 4 of "Apply" and change the stage: They replied, Interview, Offer or Rejected.':
    'Cuando una empresa responda, abre el empleo, baja hasta el paso 4 de "Postularse" y cambia la etapa: Respondieron, Entrevista, Oferta o Rechazado.',
  'Step 4 also lets you correct the date and which CV and letter you sent.':
    'El paso 4 también te deja corregir la fecha y qué CV y qué carta enviaste.',
  'Linux Mint': 'Linux Mint',
  'On your main computer.': 'En tu computadora principal.',
  'Run the setup, choosing when the daily search should start.':
    'Ejecuta la instalación, eligiendo a qué hora debe empezar la búsqueda diaria.',
  'It finishes without errors.': 'Termina sin errores.',
  'Install Node 24 or newer, and copy or clone the project.':
    'Instala Node 24 o más nuevo, y copia o clona el proyecto.',
  'Open a terminal in the project folder and run the command, with the time you want.':
    'Abre una terminal en la carpeta del proyecto y ejecuta el comando, con la hora que quieras.',
  'To stop the daily search later, run ./setup.sh --remove-daily.':
    'Para detener la búsqueda diaria más adelante, ejecuta ./setup.sh --remove-daily.',
  'It is safe to run again: it never deletes your data.': 'Es seguro ejecutarla otra vez: nunca borra tus datos.',
  'Start the app with "Job matches" in the menu.': 'Inicia la app con "Job matches" en el menú.',
  'A window with a log opens, App and Pages say Running, and Open the app works. A new computer starts empty until you set it up.':
    'Se abre una ventana con un registro, App y Pages dicen Running, y Open the app funciona. Una computadora nueva empieza vacía hasta que la configures.',
  'Open the Mint menu, type "Job matches" and press Enter. The setup adds it there.':
    'Abre el menú de Mint, escribe "Job matches" y presiona Enter. La instalación lo agrega ahí.',
  'Wait for the green dots and press Open the app.': 'Espera los puntos verdes y presiona Open the app.',
  'Press Quit to stop the app. Closing the window only hides it as an icon beside the clock; on a desktop with no place for such icons, closing the window stops the app.':
    'Presiona Quit para detener la app. Cerrar la ventana solo la oculta como un ícono junto al reloj; en un escritorio sin lugar para esos íconos, cerrar la ventana detiene la app.',
  'Prefer the terminal? Run ./start.sh and open http://localhost:5173. To keep your jobs and answers, close the app on both computers and copy backend/data/jobs.db over before the first start.':
    '¿Prefieres la terminal? Ejecuta ./start.sh y abre http://localhost:5173. Para conservar tus empleos y respuestas, cierra la app en las dos computadoras y copia backend/data/jobs.db a la nueva antes del primer inicio.',
  'Wait for the next daily search. Run the app on one computer only.':
    'Espera la próxima búsqueda diaria. Usa la app en una sola computadora.',
  'The digest arrives in Telegram without you doing anything.': 'El resumen llega a Telegram sin que hagas nada.',
  'Leave the computer on at the time you chose.': 'Deja la computadora encendida a la hora que elegiste.',
  'Keep the app running too: the Telegram buttons work only while it is.':
    'Deja también la app funcionando: los botones de Telegram solo funcionan mientras lo esté.',
  'Two copies of the app cannot listen to the same Telegram bot, so close the one on the other computer.':
    'Dos copias de la app no pueden escuchar al mismo bot de Telegram, así que cierra la de la otra computadora.',
  'Target job': 'Empleo objetivo',
  'A kind of job you want, such as IT support, with its titles, search words and places.':
    'Un tipo de empleo que quieres, como soporte de TI, con sus títulos, palabras de búsqueda y lugares.',
  Match: 'Coincidencia',
  'A job the app found that fits one of your target jobs. Its score goes from 0 to 100.':
    'Un empleo que la app encontró y que encaja con uno de tus empleos objetivo. Su puntaje va de 0 a 100.',
  'Documents, or drafts': 'Documentos, o borradores',
  'A CV (the app calls it Resume) and a cover letter the AI writes for one job, from your own CV. They are saved with that job, and nobody receives them until you send them.':
    'Un CV y una carta de presentación que la IA escribe para un empleo, a partir de tu propio CV. Se guardan con ese empleo, y nadie los recibe hasta que tú los envíes.',
  'The button that makes the AI write those documents. It is in Matches, under "Apply", once you open a job.':
    'El botón que hace que la IA escriba esos documentos. Está en Coincidencias, bajo "Postularse", cuando abres un empleo.',
  'Everyday model and writing model': 'Modelo de uso diario y modelo de redacción',
  'the two AIs. The everyday one rates jobs; the writing one writes to companies.':
    'las dos IA. El de uso diario califica empleos; el de redacción les escribe a las empresas.',
  Digest: 'Resumen',
  'The daily Telegram message with your best new jobs.':
    'El mensaje diario de Telegram con tus mejores empleos nuevos.',
  'Ready-made LinkedIn and Indeed searches for when you browse yourself.':
    'Búsquedas de LinkedIn e Indeed ya armadas para cuando navegas por tu cuenta.',
  Panel: 'Panel',
  'The box the extension shows at the bottom right of a form, saying what it filled and what is left.':
    'El cuadro que la extensión muestra abajo a la derecha de un formulario, con lo que completó y lo que falta.',
  'Open question': 'Pregunta abierta',
  'One that needs sentences, such as "Why do you want to work here?" Write drafts answers these.':
    'Una que pide oraciones, como "¿Por qué quieres trabajar aquí?" Write drafts las responde.',
  Works: 'Funciona',
  Problem: 'Problema',
  Skip: 'Omitir',
  '{done} of {total} done, {n} problems': [
    '{done} de {total} hechos, {n} problema',
    '{done} de {total} hechos, {n} problemas',
  ],
  'How to use it': 'Cómo se usa',
  'Good to know: ': 'Conviene saber: ',
  'What did you see?': '¿Qué viste?',
  'What went wrong: {step}': 'Qué salió mal: {step}',
  'It works if: ': 'Funciona si: ',
  'Everything is checked': 'Todo está revisado',
  'Copy the report to share problems.': 'Copia el informe para compartir los problemas.',
  'Could not copy': 'No se pudo copiar',
  'Copy report': 'Copiar informe',
  'Clear all marks and notes?': '¿Borrar todas las marcas y notas?',
  'Manual and test checklist': 'Manual y lista de pruebas',
  'Steps done': 'Pasos hechos',
  'Every function of the app, with how to use it and how to tell that it works. Mark each one as you try it. If something breaks, write what you saw, then press Copy report and paste it to Claude. Your marks are saved in this browser.':
    'Todas las funciones de la app, con cómo usarlas y cómo saber que funcionan. Marca cada una a medida que la pruebes. Si algo falla, escribe lo que viste, luego presiona Copiar informe y pégalo en Claude. Tus marcas se guardan en este navegador.',
  'Words used here': 'Palabras que se usan aquí',
  'Open all instructions': 'Abrir todas las instrucciones',
  'Show only what is left': 'Mostrar solo lo que falta',
  'Clear all marks': 'Borrar todas las marcas',

  // Messages from the backend, by code
  'Something went wrong in the app. Try again.': 'Algo salió mal en la app. Intenta de nuevo.',
  'Add your CV first.': 'Primero agrega tu CV.',
  'Add a target job first, and keep at least one switched on.':
    'Primero agrega un empleo objetivo, y deja al menos uno activado.',
  'A search is running. Wait for it to finish.': 'Hay una búsqueda en curso. Espera a que termine.',
  'No AI model is set for this. Add one in Settings first.':
    'No hay un modelo de IA para esto. Agrega uno en Configuración.',
  'The answer from the AI could not be used. Try again.': 'No se pudo usar la respuesta de la IA. Intenta de nuevo.',
  'That answer is not a usable target draft. Copy the whole answer, from the first brace to the last.':
    'Esa respuesta no sirve como borrador de objetivo. Copia la respuesta completa, desde la primera llave hasta la última.',
  'That is not a web address. Copy the link from the address bar of the job page.':
    'Eso no es una dirección web. Copia el enlace de la barra de direcciones de la página del empleo.',
  'No message found. Open your bot in Telegram, send it any message, and try again.':
    'No se encontró ningún mensaje. Abre tu bot en Telegram, envíale cualquier mensaje e intenta de nuevo.',
  'Mark the job as applied first.': 'Primero marca el empleo como postulado.',
  'Pictures cannot be checked for contact details, so they are not sent while contact details are kept from the model. Paste the text instead.':
    'No se puede revisar si una imagen tiene datos de contacto, así que no se envían mientras tus datos de contacto se ocultan al modelo. Pega el texto.',
  'That target job no longer exists.': 'Ese empleo objetivo ya no existe.',
  'That job no longer exists.': 'Ese empleo ya no existe.',
  'That model is no longer saved.': 'Ese modelo ya no está guardado.',
  'This chat stays in the language it started in, so nothing is lost. A reload starts a new one.':
    'Este chat sigue en el idioma en que empezó, así no se pierde nada. Al recargar la página empieza uno nuevo.',
  'Connecting…': 'Conectando…',
  'Asking Claude for a first answer. This can take half a minute.':
    'Pidiéndole a Claude una primera respuesta. Puede tardar medio minuto.',
  'It reads your CV, rates how well each job fits you and writes your applications. Paste an API key from an AI provider; some are free.':
    'Lee tu CV, califica qué tan bien encaja cada empleo contigo y escribe tus postulaciones. Pega una clave de API de un proveedor de IA; algunas son gratuitas.',
  'Looking for Claude Code…': 'Buscando Claude Code…',
  '{check} Claude Code is at {path}': '{check} Claude Code está en {path}',
  'Still not found. Paste its location above.': 'Todavía no aparece. Pega su ubicación arriba.',
  'Claude Code is not at that location.': 'Claude Code no está en esa ubicación.',
  Check: 'Comprobar',
  'Claude Code was not found on this computer. {install}, open it once to sign in with your Claude account, then press Check.':
    'No se encontró Claude Code en esta computadora. {install}, ábrelo una vez para iniciar sesión con tu cuenta de Claude y presiona Comprobar.',
  'Install it': 'Instálalo',
  'Location of Claude Code': 'Ubicación de Claude Code',
  'Already installed? Paste its location': '¿Ya está instalado? Pega su ubicación',
  'To find it, type {command} in a terminal.': 'Para encontrarla, escribe {command} en una terminal.',
  'Another one': 'Otro',
  Connect: 'Conectar',
  'Leave empty for a local server.': 'Déjala vacía para un servidor local.',
  'Get a key from {name}': 'Obtener una clave de {name}',
  'It is stored on this computer only.': 'Se guarda solo en esta computadora.',
  'As the provider writes it.': 'Tal como lo escribe el proveedor.',
  'See the names': 'Ver los nombres',
  Provider: 'Proveedor',
  "Don't have an API key? {claude}.": '¿No tienes una clave de API? {claude}.',
  'Use your Claude subscription with the Claude bridge': 'Usa tu suscripción de Claude con el puente de Claude',
  'Claude Code was not found when it was needed. Check its location above.':
    'No se encontró Claude Code cuando hizo falta. Revisa su ubicación arriba.',
  'Claude Code is not signed in. Open it once, sign in with your Claude account, then try again.':
    'Claude Code no tiene la sesión iniciada. Ábrelo una vez, inicia sesión con tu cuenta de Claude y vuelve a intentarlo.',
  'The Claude bridge did not start. Open the app from its own window (Job matches), which starts it, then try again.':
    'El puente de Claude no se inició. Abre la app desde su propia ventana (Job matches), que lo inicia, y vuelve a intentarlo.',
  'The Claude bridge lets the app use your Claude subscription through {program}, a free program from Anthropic. What the app asks counts toward your plan’s limits.':
    'El puente de Claude permite que la app use tu suscripción de Claude a través de {program}, un programa gratuito de Anthropic. Lo que pide la app cuenta para los límites de tu plan.',
  'Use an API key instead': 'Usar una clave de API',
  'Nothing answered at that address. Check it, and your internet connection.':
    'Nada respondió en esa dirección. Revísala, y también tu conexión a internet.',
  // Interview practice
  'Answer##verb': 'Responder',
  'That practice no longer exists.': 'Esa práctica ya no existe.',
  'That question was already answered. Reload the page.': 'Esa pregunta ya fue respondida. Recarga la página.',
  'Interview practice': 'Práctica de entrevista',
  'First call with HR': 'Primera llamada con RR. HH.',
  'Technical interview': 'Entrevista técnica',
  'With the manager': 'Con el responsable del equipo',
  'As the posting': 'El del aviso',
  'Practice is always for one job. Open a job and choose "Practice the interview".':
    'La práctica es siempre para un empleo. Abre un empleo y elige "Practicar la entrevista".',
  'Go to your matches': 'Ir a tus coincidencias',
  '{n} questions': ['{n} pregunta', '{n} preguntas'],
  Start: 'Empezar',
  Length: 'Duración',
  'It needs an AI model. {link}.': 'Necesita un modelo de IA. {link}.',
  'Add one in Settings': 'Agrega uno en Configuración',
  'Delete for good?': '¿Borrar para siempre?',
  Delete: 'Borrar',
  'See the review': 'Ver la revisión',
  'Continue##a practice': 'Continuar',
  '{done} of {total} answered': '{done} de {total} respondidas',
  '{n} answers kept': ['{n} respuesta guardada', '{n} respuestas guardadas'],
  'Your practices for this job': 'Tus prácticas para este empleo',
  'That was the last question': 'Esa fue la última pregunta',
  'You skipped every question, so there is nothing to review.':
    'Omitiste todas las preguntas, así que no hay nada que revisar.',
  'Answer as you would say it aloud': 'Responde como lo dirías en voz alta',
  'Question {n} of {total}': 'Pregunta {n} de {total}',
  'The whole interview': 'La entrevista completa',
  'Work on this before the interview': 'Trabaja esto antes de la entrevista',
  'What they may notice is missing': 'Lo que pueden notar que falta',
  'No general comments. Open each question to see its review.':
    'Sin comentarios generales. Abre cada pregunta para ver su revisión.',
  'What they want to know: {why}': 'Qué quieren saber: {why}',
  'Answer it now': 'Responderla ahora',
  'Reading your answer…': 'Leyendo tu respuesta…',
  'No longer kept': 'Ya no está guardada',
  'Kept for the day of the interview': 'Guardada para el día de la entrevista',
  'Keep this answer': 'Guardar esta respuesta',
  'You skipped this one.': 'Omitiste esta pregunta.',
  'What worked': 'Lo que funcionó',
  'Change this first': 'Cambia esto primero',
  'The review left this answer out. Try it again to get one.':
    'La revisión no incluyó esta respuesta. Inténtala de nuevo para tener una.',
  'Your answer, stronger': 'Tu respuesta, mejorada',
  'The answer you kept': 'La respuesta que guardaste',
  'Your review': 'Tu revisión',
  'Practice again': 'Practicar de nuevo',
  Questions: 'Preguntas',
  'Get ready for the interview': 'Prepárate para la entrevista',
  'Answer likely questions for this job and see how to answer them better.':
    'Responde preguntas probables para este empleo y mira cómo responderlas mejor.',
  'Your background, why this job, what you expect': 'Tu recorrido, por qué este empleo y qué esperas',
  'How you used what they ask for, and what you decided': 'Cómo usaste lo que piden y qué decidiste',
  'How you work, and what you would do in the role': 'Cómo trabajas y qué harías en el puesto',
  'Your answers are saved': 'Tus respuestas quedan guardadas',
  'All practices': 'Todas las prácticas',
  'Review##noun': 'Revisión',
  'One to two minutes is a good length for most answers.':
    'Entre uno y dos minutos es una buena duración para la mayoría de las respuestas.',
  'Answer (Enter)': 'Responder (Enter)',
  'Enter to answer, Shift+Enter for a new line. Every answer is saved.':
    'Enter para responder, Shift+Enter para una línea nueva. Cada respuesta queda guardada.',
  Interviewer: 'Entrevistador',
  'The interviewer is thinking': 'El entrevistador está pensando',
  'Say it again, better': 'Dilo de nuevo, mejor',
  'About {n} s aloud': 'Unos {n} s en voz alta',
  'About {n} min aloud': 'Unos {n} min en voz alta',
  'Reading the posting and your CV. This can take a minute.': 'Leyendo el aviso y tu CV. Puede tardar un minuto.',
  '{n} of {total}': '{n} de {total}',
  'Finish##practice': 'Terminar',
  'Skipped##question': 'Omitida',
  'Try again##answer': 'Intentar de nuevo',
  'Kept##answer': 'Guardada',
  Hint: 'Pista',
  'Why they ask': 'Motivo',
  'Reading your answers. This can take a minute.': 'Leyendo tus respuestas. Puede tardar un minuto.',
  'That was my last question. Shall we look at how it went?': 'Esa fue mi última pregunta. ¿Vemos cómo te fue?',
  Feedback: 'Comentarios',
  'Keep my answer': 'Guardar mi respuesta',
  'Answering it now': 'Respondiéndola ahora',
  'Another try': 'Otro intento',
  'Who are you meeting?': '¿Con quién te reúnes?',
  'It asks likely questions for this job, one at a time, then shows you how to answer them better.':
    'Te hace preguntas probables para este empleo, de a una, y después te muestra cómo responderlas mejor.',
  'Press to let it go': 'Presiona para quitarla',
  'Keep it for the day of the interview': 'Guárdala para el día de la entrevista',
  'Go through the answers': 'Ver las respuestas una por una',
  'Back to the overview': 'Volver al resumen',
  'Next question': 'Siguiente pregunta',
  'Practice the interview': 'Practicar la entrevista',
  'That job search no longer exists.': 'Esa búsqueda de empleo ya no existe.',
  'Change to "{name}"': 'Cambio en «{name}»',
  'Nothing would change.': 'No cambiaría nada.',
  'Applied. {review}.': 'Aplicado. {review}.',
  'Apply this change': 'Aplicar este cambio',
  'Where it searches stays as it is.': 'Dónde busca queda igual.',
  'Saved. It looks in {places}. {review}.': 'Guardado. Busca en {places}. {review}.',
  'First describe the job you want, in a few words.': 'Primero describe el empleo que quieres, en pocas palabras.',
  'Target saved. It looks in {places}; change that under Where you can work.':
    'Objetivo guardado. Busca en {places}; cámbialo en Dónde puedes trabajar.',
  'Say where you live and where to look': 'Di dónde vives y dónde buscar',
  'Your country decides which job boards and offices are within reach, and the currency you are paid in. Then pick the job boards to search. You say which places you want to work in later.':
    'Tu país define qué portales y oficinas te quedan al alcance y en qué moneda cobras. Después eliges en qué portales buscar. Los lugares donde quieres trabajar los dices más adelante.',
  'Your country and job boards are saved.': 'Tu país y tus portales están guardados.',
  'Changes here are saved as you make them.': 'Los cambios de esta página se guardan solos.',
  'Jobs in every country. No account needed.': 'Empleos de todos los países. No hace falta cuenta.',
  'Searches with your own LinkedIn account, in a browser window you sign in to.':
    'Busca con tu propia cuenta de LinkedIn, en una ventana del navegador donde inicias sesión.',
  'Jobs in your country.': 'Empleos en tu país.',
  'Jobs in your country. Opens a browser window while it searches.':
    'Empleos en tu país. Abre una ventana del navegador mientras busca.',
  'Tech jobs in Latin America.': 'Empleos de tecnología en Latinoamérica.',
  'Remote jobs, mostly in tech.': 'Empleos remotos, sobre todo de tecnología.',
  'Careers pages of companies you list under Settings.':
    'Páginas de empleo de las empresas que anotes en Configuración.',
  'Choose at least one job board.': 'Elige al menos un portal.',
  'Job boards to search': 'Portales donde buscar',
  'Untick the ones you do not want. You can change them later under Settings.':
    'Desmarca los que no quieras. Puedes cambiarlos después en Configuración.',
  City: 'Ciudad',
  'Office and hybrid jobs are looked for in your city. You can add other places for each target job.':
    'Los empleos presenciales e híbridos se buscan en tu ciudad. Puedes sumar otros lugares en cada empleo objetivo.',
  'New target jobs look for office and hybrid jobs here. Each target keeps its own places.':
    'Los nuevos empleos objetivo buscan aquí empleos presenciales e híbridos. Cada objetivo guarda sus propios lugares.',
  'How to make it good': 'Cómo hacerlo bien',
  'Put in everything, not only jobs: side projects, freelance work, teaching, volunteering. The profile is a pool; each application takes only what fits the job.':
    'Pon todo, no solo empleos: proyectos propios, trabajos freelance, docencia, voluntariado. El perfil es una reserva; cada postulación toma solo lo que encaja con el empleo.',
  'Give each job a few short lines, one thing you did per line, with numbers where you have them: people served, time saved, team size, results.':
    'Dale a cada empleo unas pocas líneas cortas, una cosa que hiciste por línea, con números cuando los tengas: personas atendidas, tiempo ahorrado, tamaño del equipo, resultados.',
  'Name the tools and methods inside those lines, and group your skills by kind (tools, languages, people skills).':
    'Nombra las herramientas y métodos dentro de esas líneas, y agrupa tus habilidades por tipo (herramientas, idiomas, habilidades con personas).',
  'Write a one-line headline that says what you are and what you are aiming for.':
    'Escribe un titular de una línea que diga qué eres y a qué apuntas.',
  'Give each language an honest level, like B2 or C1. Forms and job ads ask for it.':
    'Dale a cada idioma un nivel honesto, como B2 o C1. Los formularios y los avisos lo piden.',
  'Make one target per kind of job, and have several. Include jobs you could land soon, not only the one you most want.':
    'Haz un objetivo por cada tipo de empleo, y ten varios. Incluye empleos que podrías conseguir pronto, no solo el que más quieres.',
  'Describe each one in two or three sentences: the role, your level, what you would like in it and what you do not want (sales, night shifts, senior roles).':
    'Describe cada uno en dos o tres oraciones: el puesto, tu nivel, lo que te gustaría y lo que no quieres (ventas, turnos de noche, puestos senior).',
  'Check the job titles it keeps. Ads name the same job in many ways, in English and in Spanish, so a long list (15 to 30) finds much more.':
    'Revisa los títulos de empleo que conserva. Los avisos llaman al mismo puesto de muchas formas, en inglés y en español, así que una lista larga (de 15 a 30) encuentra mucho más.',
  'Add words to leave out, like senior, lead or sales. The more you add, the cleaner your matches.':
    'Agrega palabras para dejar afuera, como senior, lead o ventas. Cuantas más agregues, más limpias tus coincidencias.',
  'Leave remote work open for the regions you can work from, and add your city for office jobs.':
    'Deja abierto el trabajo remoto para las regiones desde donde puedes trabajar, y agrega tu ciudad para empleos presenciales.',
  'Once matches come in, mark the ones you like and skip the rest: the ranking learns from it.':
    'Cuando lleguen coincidencias, marca las que te gustan y descarta el resto: el orden aprende de eso.',
  'Only PDFs, Word files and pictures can be added as files.':
    'Solo se pueden agregar como archivos PDF, archivos de Word e imágenes.',
  'Write the first draft with an online chat': 'Escribe el primer borrador con un chat en línea',
  'Or paste your CV or a few notes about your work here': 'O pega aquí tu CV o algunas notas sobre tu trabajo',
  'Notes about your work': 'Notas sobre tu trabajo',
  'Paste the whole answer from the chat here': 'Pega aquí la respuesta completa del chat',
  'Answer from the chat': 'Respuesta del chat',
  'Only PDFs and Word files can go into a copied prompt.':
    'En un prompt copiado solo pueden ir PDF y archivos de Word.',
  'Wait until your files are read.': 'Espera a que se lean tus archivos.',
  'Add your CV or write a few notes first.': 'Primero agrega tu CV o escribe algunas notas.',
  'Prompt copied. Paste it into the chat.': 'Prompt copiado. Pégalo en el chat.',
  'Your draft is ready beside this chat. Check each part, correct what is wrong and save it.':
    'Tu borrador está listo junto a este chat. Revisa cada parte, corrige lo que esté mal y guárdalo.',
  'Use an online chat': 'Usar un chat en línea',
  'No AI model here, or only a free one? Any chat you already use can write the first draft: ChatGPT, Claude or Gemini, free plans too. You copy one prompt there and paste its answer back.':
    '¿No tienes un modelo de IA aquí, o solo uno gratuito? Cualquier chat que ya uses puede escribir el primer borrador: ChatGPT, Claude o Gemini, también en sus planes gratuitos. Copias un prompt allí y pegas su respuesta aquí.',
  'Add your CV': 'Agrega tu CV',
  'Add a PDF or Word file': 'Agregar un PDF o archivo de Word',
  'Copy the prompt and paste it into the chat': 'Copia el prompt y pégalo en el chat',
  'Your email, phone and links are left out of it; the app fills them in.':
    'Tu correo, teléfono y enlaces quedan fuera; la app los completa.',
  'Paste its answer here': 'Pega aquí su respuesta',
  'No AI model, or only a free one?': '¿Sin modelo de IA, o solo uno gratuito?',
  'Write the first draft with ChatGPT, Claude or another online chat you already use.':
    'Escribe el primer borrador con ChatGPT, Claude u otro chat en línea que ya uses.',
  'There is no saved profile yet. Build it under Your CV.': 'Todavía no hay un perfil guardado. Ármalo en Tu CV.',
  'Your profile file': 'El archivo de tu perfil',
  'Your saved profile as a JSON file: a copy to keep, or to load on another computer (Your CV, Upload a JSON file).':
    'Tu perfil guardado como archivo JSON: una copia para guardar o para cargar en otra computadora (Tu CV, Subir un archivo JSON).',
  'Export profile as JSON': 'Exportar el perfil como JSON',
  'Every question already has an answer.': 'Todas las preguntas ya tienen respuesta.',
  'Reading your profile…': 'Leyendo tu perfil…',
  'Your profile does not answer the empty questions. They are yours to fill in.':
    'Tu perfil no responde las preguntas vacías. Esas las completas tú.',
  'The everyday model answers what your profile shows. Personal choices, pay and papers stay empty.':
    'El modelo de uso diario responde lo que muestra tu perfil. Las decisiones personales, el sueldo y los papeles quedan vacíos.',
  'Fill from my profile': 'Completar desde mi perfil',
  '{n} answers filled in from your profile. Check them and save.': [
    '{n} respuesta completada desde tu perfil. Revísala y guarda.',
    '{n} respuestas completadas desde tu perfil. Revísalas y guarda.',
  ],
  'Describe the job you want': 'Describe el empleo que quieres',
  'Copy the prompt into the AI chat': 'Copia el prompt en el chat de IA',
  'For your field': 'Para tu área',
  'Fill from my profile also adds the questions forms ask people in your field, answered where your CV can.':
    'Completar desde mi perfil también agrega las preguntas que los formularios hacen en tu área, respondidas donde tu CV alcanza.',
  'Your profile has nothing more for these. Pay, start date and papers are yours to fill in.':
    'Tu perfil no tiene nada más para estos. El sueldo, la fecha de inicio y los papeles los completas tú.',
  'Takes your English level, links and country from your profile. Pay, start date and papers stay yours.':
    'Toma de tu perfil tu nivel de inglés, tus enlaces y tu país. El sueldo, la fecha de inicio y los papeles quedan para ti.',
  '{n} questions for your field added.': ['{n} pregunta de tu área agregada.', '{n} preguntas de tu área agregadas.'],
  'Backups saved': 'Copias de seguridad guardadas',
  'For example E:\\Backups\\jobs or /media/usb/jobs': 'Por ejemplo E:\\Copias\\empleos o /media/usb/empleos',
  'No backup made yet.': 'Todavía no se hizo ninguna copia.',
  'The last backup failed ({when}): {error}': 'La última copia falló ({when}): {error}',
  'Last backup: {when}, {file}': 'Última copia: {when}, {file}',
  'Database backed up.': 'Copia de la base de datos hecha.',
  Backups: 'Copias de seguridad',
  'A copy of everything the app keeps (jobs, ratings, profile, settings), saved after a search at most once a day. Pick a folder on another drive, a USB stick or a synced cloud folder.':
    'Una copia de todo lo que guarda la app (empleos, calificaciones, perfil, ajustes), hecha después de una búsqueda, como mucho una vez por día. Elige una carpeta en otro disco, un pendrive o una carpeta sincronizada en la nube.',
  'Backup folder': 'Carpeta de copias',
  'Copies to keep': 'Copias a conservar',
  'Older copies in that folder are removed. Other files there are left alone.':
    'Las copias más viejas de esa carpeta se borran. Los demás archivos no se tocan.',
  'Back up now': 'Hacer una copia ahora',
  'To go back to a copy: quit the app, put the copy in its data folder in place of jobs.db (named jobs.db), and delete jobs.db-wal and jobs.db-shm if they are there.':
    'Para volver a una copia: cierra la app, pon la copia en su carpeta de datos en lugar de jobs.db (con el nombre jobs.db) y borra jobs.db-wal y jobs.db-shm si están.',
  'That code is not right. Look again in Settings on the computer.':
    'Ese código no es correcto. Míralo otra vez en Configuración, en la computadora.',
  'Too many wrong codes. Wait ten minutes and try again.':
    'Demasiados códigos equivocados. Espera diez minutos y vuelve a intentarlo.',
  'This can only be changed on the computer the app runs on.':
    'Esto solo se puede cambiar en la computadora donde corre la app.',
  'Open the app': 'Abrir la app',
  'Open the app on this device': 'Abrir la app en este dispositivo',
  'Type the pairing code shown on the computer, in Settings under Other devices. This device then stays signed in.':
    'Escribe el código de vinculación que aparece en la computadora, en Configuración, en Otros dispositivos. Después este dispositivo queda conectado.',
  'Pairing code': 'Código de vinculación',
  'You are on another device. These can only be changed on the computer itself.':
    'Estás en otro dispositivo. Esto solo se puede cambiar en la computadora misma.',
  'Make a new code? Every device signed in now has to type the new one.':
    '¿Hacer un código nuevo? Cada dispositivo conectado tendrá que escribir el nuevo.',
  'New code made. Other devices were signed out.': 'Código nuevo creado. Los otros dispositivos se desconectaron.',
  'Open on the other device': 'Abre en el otro dispositivo',
  'This computer is not connected to a network right now.': 'Esta computadora no está conectada a una red ahora.',
  'Typed once on each device, which then stays signed in.':
    'Se escribe una vez en cada dispositivo, que después queda conectado.',
  'Signed in: {devices}': 'Conectados: {devices}',
  'No device signed in yet.': 'Todavía no hay dispositivos conectados.',
  'New code': 'Código nuevo',
  'Let devices on my network open the app': 'Dejar que los dispositivos de mi red abran la app',
  Port: 'Puerto',
  'The first time, Windows may ask whether Node.js can use the network: allow it on private networks.':
    'La primera vez, Windows puede preguntar si Node.js puede usar la red: permítelo en redes privadas.',
  'Other devices': 'Otros dispositivos',
  'Open the app from your phone or another computer on the same network, while it runs here. Turn it on only on a network you trust, like your home Wi-Fi: what the app shows travels over it without its own encryption.':
    'Abre la app desde tu celular u otra computadora en la misma red, mientras corre aquí. Actívalo solo en una red de confianza, como el Wi-Fi de tu casa: lo que muestra la app viaja por ella sin cifrado propio.',
  'Only jobs in {country}': 'Solo empleos en {country}',
};
