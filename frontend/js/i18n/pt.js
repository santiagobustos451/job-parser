// Portuguese: Brazilian, "você", short and plain like the English.
// The key is the English sentence in the code; a pair is [one, several] for tn(). Keep every {placeholder}.
// Words used on every screen ("vaga" is feminine: descartada, arquivada, nova):
//   job: vaga · posting: anúncio · match: vaga compatível · target (job): (vaga-)alvo · search: busca
//   job board: site (de vagas) · To review: Revisar · Shortlist: Escolhidas · Interested: Interessa
//   apply / application / Applied: candidatar-se / candidatura / Enviada · skip: descartar · archive: arquivar
//   rate / rating (the AI's): avaliar / avaliação · score: pontuação · CV: currículo · cover letter: carta de apresentação
//   AI model: modelo de IA · everyday / writing model: modelo do dia a dia / de redação · API key: chave de API
//   Settings: Configurações · Setup: Primeiros passos · Launch pad: Acessos rápidos · digest: resumo
export const pt = {
  // Menu, shared pieces, search status, Setup
  Matches: 'Vagas compatíveis',
  Search: 'Busca',
  'Matches##bottom bar': 'Vagas',
  'Target jobs##bottom bar': 'Alvos',
  'Target jobs': 'Vagas-alvo',
  Stats: 'Estatísticas',
  'Launch pad': 'Acessos rápidos',
  'Your CV': 'Seu currículo',
  'Form answers': 'Respostas de formulários',
  Settings: 'Configurações',
  Setup: 'Primeiros passos',
  'Find jobs': 'Buscar vagas',
  'Set up': 'Preparar',
  Main: 'Principal',
  'Skip to content': 'Ir para o conteúdo',
  'Search finished. {result}': 'Busca concluída. {result}',
  'See matches': 'Ver vagas',
  '{finished} Next: {step}.': '{finished} A seguir: {step}.',
  '{updated} Press Restart in its window to finish.': '{updated} Clique em Restart na janela dele para concluir.',
  'The app was updated.': 'O app foi atualizado.',
  'Backend offline': 'Servidor desligado',
  'Setup: {done} of {total} done': 'Primeiros passos: {done} de {total}',
  'Backend not reachable': 'Não foi possível conectar ao servidor',
  'Can\'t reach the backend at {address}. Start it with "npm start" in the backend folder.':
    'Não foi possível conectar ao servidor em {address}. Inicie-o com "npm start" na pasta backend.',
  'Date unknown': 'Data desconhecida',
  'today {time}': 'hoje {time}',
  'yesterday {time}': 'ontem {time}',
  'Searching: {done} of {total} job boards done': 'Buscando: {done} de {total} sites concluídos',
  'Searching the job boards': 'Buscando nos sites de vagas',
  'Rating jobs: {done} of {total} targets done': 'Avaliando vagas: {done} de {total} alvos concluídos',
  'The search failed.': 'A busca falhou.',
  'Your saved jobs were scored again. None needed a new AI rating.':
    'Suas vagas salvas foram pontuadas de novo. Nenhuma precisou de nova avaliação da IA.',
  '{n} saved jobs were rated.': ['{n} vaga salva foi avaliada.', '{n} vagas salvas foram avaliadas.'],
  '{n} new jobs.': ['{n} vaga nova.', '{n} vagas novas.'],
  '{n} job boards had problems.': ['{n} site teve problemas.', '{n} sites tiveram problemas.'],
  'Search running': 'Busca em andamento',
  'Last search: {when}': 'Última busca: {when}',
  'It failed': 'Falhou',
  'Choose a country': 'Escolha um país',
  Continue: 'Continuar',
  'Connect an AI model': 'Conecte um modelo de IA',
  'Connect a model': 'Conectar um modelo',
  'Your AI model is connected.': 'Seu modelo de IA está conectado.',
  'Build your profile': 'Monte seu perfil',
  'Drop in an old CV, a link or a few notes. The AI turns them into your profile and asks about what is missing. Nothing you add is kept except the profile you save.':
    'Adicione um currículo antigo, um link ou algumas anotações. A IA transforma isso no seu perfil e pergunta o que falta. Nada do que você adiciona é guardado, só o perfil que você salvar.',
  'Build my profile': 'Montar meu perfil',
  'Your profile is saved.': 'Seu perfil foi salvo.',
  'Say what jobs you want': 'Diga que vagas você quer',
  'Describe a role in your own words and where you can work. The app turns it into search words and rules, and you can have several.':
    'Descreva um cargo com suas palavras e onde você pode trabalhar. O app transforma isso em palavras de busca e regras, e você pode ter vários.',
  'Add a target job': 'Adicionar uma vaga-alvo',
  'Your first target job is saved.': 'Sua primeira vaga-alvo foi salva.',
  'Run your first search': 'Faça sua primeira busca',
  'The app reads the job boards, keeps what fits your targets and ranks it. The first search takes a while; you can leave it running.':
    'O app lê os sites de vagas, fica com o que combina com seus alvos e ordena. A primeira busca demora um pouco; você pode deixá-la rodando.',
  'Go to Search': 'Ir para Busca',
  'Welcome to Job matches': 'Boas-vindas ao Job matches',
  'You are set up': 'Está tudo pronto',
  'Almost there': 'Quase lá',
  'It searches the job boards for you every day, keeps the jobs that fit what you want, ranks them against your CV, and helps you write each application. Everything stays on this computer.':
    'Ele busca nos sites de vagas para você todos os dias, fica com as vagas que combinam com o que você quer, ordena de acordo com seu currículo e ajuda a escrever cada candidatura. Tudo fica neste computador.',
  'Everything is in place. Run a search to see your first matches.':
    'Está tudo no lugar. Faça uma busca para ver suas primeiras vagas compatíveis.',
  'Each step is done once. After that, finding new jobs takes one click.':
    'Cada passo é feito uma vez só. Depois, encontrar vagas novas é um clique.',
  'Setup steps done': 'Passos concluídos',
  'All set. One thing left: your first search.': 'Tudo pronto. Falta uma coisa: sua primeira busca.',
  '{done} of {total} done': '{done} de {total} concluídos',
  'After the step before': 'Depois do passo anterior',
  Change: 'Alterar',
  'Stuck? The {manual} explains every page.': 'Travou? O {manual} explica cada página.',
  manual: 'manual',

  // Matches, adding a job, applications
  Remote: 'Remoto',
  Hybrid: 'Híbrido',
  'On-site': 'Presencial',
  'New##job': 'Nova',
  Interested: 'Interessa',
  Applied: 'Enviada',
  Skipped: 'Descartada',
  Archived: 'Arquivada',
  Resume: 'Currículo',
  'Cover letter': 'Carta de apresentação',
  'Resume sent': 'Currículo enviado',
  'Cover letter sent': 'Carta enviada',
  'Download resume PDF': 'Baixar o currículo em PDF',
  'Download cover letter PDF': 'Baixar a carta em PDF',
  'To review': 'Revisar',
  Shortlist: 'Escolhidas',
  'Moved to To review': 'Movida para Revisar',
  'Moved to Shortlist': 'Movida para Escolhidas',
  'Moved to Applied': 'Movida para Enviada',
  'Moved to Skipped': 'Movida para Descartada',
  'Check who can apply': 'Veja quem pode se candidatar',
  'Remote, but the posting does not say whether people in your region can apply':
    'Remoto, mas o anúncio não diz se pessoas da sua região podem se candidatar',
  'May require living there': 'Pode exigir morar lá',
  'Remote, but limited to a region you do not live in': 'Remoto, mas limitado a uma região onde você não mora',
  'Requires moving': 'Exige mudança',
  'An office job abroad, kept because it scores high': 'Uma vaga presencial no exterior, mantida pela pontuação alta',
  'Nothing new to review': 'Nada novo para revisar',
  'Run a search to find and rank more jobs.': 'Faça uma busca para encontrar e classificar mais vagas.',
  'Your shortlist is empty': 'Nenhuma vaga escolhida ainda',
  'Mark a job as Interested to keep it here while you prepare the application.':
    'Marque uma vaga como Interessa para mantê-la aqui enquanto prepara a candidatura.',
  'No applications yet': 'Nenhuma candidatura ainda',
  'Mark a job as Applied and it shows here, with how long you have been waiting.':
    'Marque uma vaga como Enviada e ela aparece aqui, com o tempo que você está esperando.',
  'Nothing skipped': 'Nada descartado',
  'Jobs you skip are kept here.': 'As vagas que você descarta ficam aqui.',
  'Nothing archived': 'Nada arquivado',
  'Old postings move here by themselves.': 'Os anúncios antigos vêm para cá sozinhos.',
  'Applied today': 'Enviada hoje',
  'Waiting {n} days': ['Esperando há {n} dia', 'Esperando há {n} dias'],
  'By email to {email}': 'Por e-mail para {email}',
  "On the company's site ({system})": 'No site da empresa ({system})',
  "On the company's site": 'No site da empresa',
  'On the job board': 'No site de vagas',
  Target: 'Alvo',
  'All targets': 'Todos os alvos',
  'More lists': 'Mais listas',
  Lists: 'Listas',
  'Latest applied first': 'Candidaturas recentes',
  Order: 'Ordem',
  'Best match first': 'Melhores primeiro',
  'Newest first': 'Mais recentes primeiro',
  'Pay in USD/EUR first': 'USD/EUR primeiro',
  'Remote first': 'Remotas primeiro',
  'Search title, company, place or text': 'Busque por título, empresa, lugar ou texto',
  'Search your matches': 'Buscar nas suas vagas compatíveis',
  'Show more': 'Mostrar mais',
  'Job details': 'Detalhes da vaga',
  'Keys: ↓ or J next, ↑ or K previous, I interested, S skip, / search':
    'Teclas: ↓/J próxima, ↑/K anterior, I interessa, S descartar, / buscar',
  'Previous job in the list (K)': 'Vaga anterior da lista (K)',
  Previous: 'Anterior',
  'Next job in the list (J)': 'Próxima vaga da lista (J)',
  Next: 'Próxima',
  'Back to list': 'Voltar à lista',
  '{at} of {total}': '{at} de {total}',
  '{at} of {total}+': '{at} de {total}+',
  'More##lists': 'Mais',
  More: 'Mais',
  'Nothing found for "{words}"': 'Nada encontrado para "{words}"',
  'Only the list and the target chosen above are searched.': 'A busca é feita só na lista e no alvo escolhidos acima.',
  'Clear the search': 'Limpar a busca',
  'Go to search': 'Ir para Busca',
  'Found since your last visit': 'Encontrada desde a sua última visita',
  'Just in': 'Acabou de chegar',
  'Applied on {date}': 'Candidatura enviada em {date}',
  'Fit score out of 100': 'Pontuação de compatibilidade de 0 a 100',
  'Apply by email': 'Candidatura por e-mail',
  'Company form': 'Formulário da empresa',
  'Date not listed': 'Sem data',
  Undo: 'Desfazer',
  'What to write': 'O que escrever',
  'Resume and cover letter': 'Currículo e carta de apresentação',
  'Resume only': 'Só o currículo',
  'Cover letter only': 'Só a carta de apresentação',
  'Model to write with': 'Modelo para escrever',
  '{model} (writing model)': '{model} (modelo de redação)',
  'Shortcut: {key}': 'Atalho: {key}',
  'Good match': 'Boa compatibilidade',
  'Poor match': 'Baixa compatibilidade',
  'Notes for yourself': 'Anotações para você',
  Notes: 'Anotações',
  Saved: 'Salvo',
  'Not recorded': 'Não registrado',
  'Draft of {date}': 'Rascunho de {date}',
  'I applied': 'Já me candidatei',
  'Applied on': 'Enviada em',
  'Back in your matches': 'De volta às suas vagas compatíveis',
  'Prompt copied. Paste it into your AI of choice': 'Prompt copiado. Cole na IA de sua preferência',
  'Copying was blocked. Select all and copy it by hand, or download it.':
    'A cópia foi bloqueada. Selecione tudo e copie à mão, ou baixe o texto.',
  'Download as text': 'Baixar como texto',
  'Writing...': 'Escrevendo...',
  'Done. Your documents are ready to download': 'Pronto. Seus documentos já podem ser baixados',
  'Done. Your documents are ready to download, and the job is marked Interested':
    'Pronto. Seus documentos já podem ser baixados e a vaga foi marcada como Interessa',
  'Write with API': 'Escrever com a API',
  'Making the PDF...': 'Gerando o PDF...',
  'PDF downloaded': 'PDF baixado',
  Copied: 'Copiado',
  Copy: 'Copiar',
  'Download PDF': 'Baixar PDF',
  'Write your CV and cover letter': 'Escreva seu currículo e sua carta de apresentação',
  'Add a model in settings to use this': 'Adicione um modelo em Configurações para usar isto',
  'Write again': 'Escrever de novo',
  'To write them here, add a model in settings.': 'Para escrevê-los aqui, adicione um modelo em Configurações.',
  'Other ways': 'Outras formas',
  'Copy a prompt with your full CV and this job, and paste it into any AI site.':
    'Copie um prompt com seu currículo completo e esta vaga, e cole em qualquer site de IA.',
  'Copy prompt': 'Copiar prompt',
  'Ask for a PDF/DOCX file': 'Pedir um arquivo PDF/DOCX',
  'Download them and read them': 'Baixe e leia os documentos',
  'Nothing written for this job yet.': 'Nada foi escrito para esta vaga ainda.',
  'Send your application': 'Envie sua candidatura',
  'The posting does not say how to apply.': 'O anúncio não diz como se candidatar.',
  'Open the form': 'Abrir o formulário',
  'Open the posting': 'Abrir o anúncio',
  'Keep track of it': 'Acompanhe a candidatura',
  'Mark it as applied': 'Marque como candidatura enviada',
  'No description was listed.': 'O anúncio não tinha descrição.',
  'Show all of it': 'Mostrar tudo',
  'Show less': 'Mostrar menos',
  'Posted {date}': 'Publicada em {date}',
  'Added by you': 'Adicionada por você',
  'Found on {source}': 'Encontrada em {source}',
  'Your decision': 'Sua decisão',
  'Company and location not listed': 'Sem empresa nem local',
  'This job is archived.': 'Esta vaga está arquivada.',
  'Restore it': 'Restaurar',
  'Open the original posting': 'Abrir o anúncio original',
  'Also posted on: ': 'Também publicada em: ',
  'Why it ranks here': 'Por que está nesta posição',
  'Not rated by the AI model yet. Ranked by keywords and title only.':
    'O modelo de IA ainda não avaliou esta vaga. Classificada só por palavras-chave e título.',
  'Keyword score {score}. Matched target: {target}.': 'Pontuação por palavras-chave: {score}. Alvo: {target}.',
  'Keyword score {score}, AI fit {fit} (rated by {model}). Matched target: {target}.':
    'Pontuação por palavras-chave: {score}; compatibilidade pela IA: {fit} (avaliada por {model}). Alvo: {target}.',
  'Keyword score {score}, AI fit {fit}. Matched target: {target}.':
    'Pontuação por palavras-chave: {score}; compatibilidade pela IA: {fit}. Alvo: {target}.',
  'Job description': 'Descrição da vaga',
  'Apply##to a job': 'Candidatar-se',
  'Your notes': 'Suas anotações',
  'Was the app right to show you this job?': 'O app acertou ao mostrar esta vaga?',
  Rating: 'Avaliação',
  'Not stated': 'Não informado',
  'you applied on {date}': 'você se candidatou em {date}',
  'you applied': 'você se candidatou',
  'you skipped it': 'você descartou',
  'marked as interested': 'marcada como Interessa',
  'it was archived': 'foi arquivada',
  'https://... (one link per line)': 'https://... (um link por linha)',
  'Links to job postings': 'Links de anúncios de vagas',
  'Read##button': 'Ler',
  'Add a job from a link': 'Adicionar vaga por link',
  'Paste the link to a job posting': 'Cole o link de um anúncio de vaga',
  'You check the details before anything is saved. A browser window may open for a moment while the page is read.':
    'Você confere os dados antes de qualquer coisa ser salva. Uma janela do navegador pode abrir por um instante enquanto a página é lida.',
  'Paste a link first': 'Cole um link primeiro',
  'Waiting...': 'Aguardando...',
  Close: 'Fechar',
  'Open it': 'Abrir',
  'Reading the page. This can take up to a minute...': 'Lendo a página. Pode levar até um minuto...',
  'Try again': 'Tentar de novo',
  'now marked as interested': 'agora marcada como Interessa',
  'Already in your list: {job} ({done}).': 'Já está na sua lista: {job} ({done}).',
  'Already in your list: {job}.': 'Já está na sua lista: {job}.',
  'Text of the job page': 'Texto da página da vaga',
  'Open the page': 'Abrir a página',
  'Paste the text of the page first': 'Cole o texto da página primeiro',
  'Read this text': 'Ler este texto',
  'Fill in by hand': 'Preencher à mão',
  'Save and rate': 'Salvar e avaliar',
  'The job needs a title': 'A vaga precisa de um título',
  'Saving and rating...': 'Salvando e avaliando...',
  'That job was already in your list': 'Essa vaga já estava na sua lista',
  'Added to your matches.': 'Adicionada às suas vagas compatíveis.',
  'Added to your matches. Score: {score}': 'Adicionada às suas vagas compatíveis. Pontuação: {score}',
  'This looks like a job already in your list: {job} ({done}). It may be the same one, posted again.':
    'Parece uma vaga que já está na sua lista: {job} ({done}). Pode ser a mesma, publicada de novo.',
  'This looks like a job already in your list: {job}. It may be the same one, posted again.':
    'Parece uma vaga que já está na sua lista: {job}. Pode ser a mesma, publicada de novo.',
  'Job title': 'Título da vaga',
  Company: 'Empresa',
  Place: 'Local',
  'How you would work': 'Como você trabalharia',
  'Posted on': 'Publicada em',
  Discard: 'Descartar',
  'Waiting for a reply': 'Aguardando resposta',
  'They replied': 'Responderam',
  Interview: 'Entrevista',
  Offer: 'Proposta',
  Rejected: 'Recusada',
  Stage: 'Etapa',

  // Search and Launch pad
  Waiting: 'Aguardando',
  Searching: 'Buscando',
  Done: 'Pronto',
  Failed: 'Falhou',
  'Search for new jobs': 'Buscar vagas novas',
  'Rate saved jobs': 'Avaliar vagas salvas',
  'Replace the ratings': 'Substituir as avaliações',
  'the current model': 'o modelo atual',
  'All active targets': 'Todos os alvos ativos',
  'Rate the best jobs of this target again with {model}? This uses your AI provider and can take a few minutes. Existing ratings are replaced.':
    'Avaliar de novo as melhores vagas deste alvo com {model}? Isso usa seu provedor de IA e pode levar alguns minutos. As avaliações atuais são substituídas.',
  'Rate the best jobs of every active target again with {model}? This uses your AI provider and can take a few minutes. Existing ratings are replaced.':
    'Avaliar de novo as melhores vagas de todos os alvos ativos com {model}? Isso usa seu provedor de IA e pode levar alguns minutos. As avaliações atuais são substituídas.',
  'Search in progress': 'Busca em andamento',
  'Search finished': 'Busca concluída',
  'Search failed': 'A busca falhou',
  'boards answered': 'sites responderam',
  'jobs they returned': 'vagas retornadas',
  'fit your targets': 'combinam com seus alvos',
  'new to you': 'novas para você',
  'No AI model is set, so jobs are ranked by keywords only.':
    'Nenhum modelo de IA está configurado, então as vagas são ordenadas só por palavras-chave.',
  '{n} problems': ['{n} problema', '{n} problemas'],
  'Recent searches': 'Buscas recentes',
  'Rated saved jobs': 'Avaliou vagas salvas',
  'Searched job boards': 'Buscou nos sites de vagas',
  'Shown above': 'Mostrada acima',
  Show: 'Mostrar',
  'Search##noun': 'Busca',
  'Looks for jobs on the boards you chose in settings, drops the ones that do not fit where you can work, and ranks the rest. A search can take a few minutes.':
    'Procura vagas nos sites que você escolheu nas configurações, descarta as que não combinam com onde você pode trabalhar e ordena o restante. Uma busca pode levar alguns minutos.',
  'No everyday model is set, so jobs are ranked by keywords only. {link}.':
    'Nenhum modelo do dia a dia está configurado, então as vagas são ordenadas só por palavras-chave. {link}.',
  'Add one in settings': 'Adicione um nas configurações',
  'More options': 'Mais opções',
  'Scores the jobs you already have and rates the ones with no AI rating yet. It does not visit the job boards, so it takes a minute or two.':
    'Pontua as vagas que você já tem e avalia as que ainda não têm avaliação de IA. Não visita os sites de vagas, então leva um ou dois minutos.',
  'Throws away the AI ratings of your best jobs and asks {model} for new ones. Use it after changing your model or your CV.':
    'Descarta as avaliações de IA das suas melhores vagas e pede novas a {model}. Use depois de mudar seu modelo ou seu currículo.',
  '{boards} are read through a browser window that opens while searching. Leave it alone until the search finishes. You can choose which screen it opens on in settings.':
    [
      '{boards} é lido em uma janela do navegador que se abre durante a busca. Não mexa nela até a busca terminar. Você pode escolher em qual tela ela abre nas configurações.',
      '{boards} são lidos em uma janela do navegador que se abre durante a busca. Não mexa nela até a busca terminar. Você pode escolher em qual tela ela abre nas configurações.',
    ],
  'Nothing found': 'Nada encontrado',
  'Blocked by the site': 'Bloqueado pelo site',
  'Not available': 'Indisponível',
  'Reading now': 'Lendo agora',
  'Waiting for the browser window': 'Aguardando a janela do navegador',
  'Not read': 'Não lido',
  Now: 'Agora',
  'Not started': 'Não iniciada',
  'Stopped here': 'Parou aqui',
  '{n} requests': ['{n} requisição', '{n} requisições'],
  '{n} jobs': ['{n} vaga', '{n} vagas'],
  'Not reached': 'Não alcançado',
  'Rating now': 'Avaliando agora',
  'Sorting and saving': 'Ordenando e salvando',
  Scoring: 'Pontuando',
  '{done} of {total}': '{done} de {total}',
  'Left out: {title} by title, {place} by place.': 'Excluídas: {title} pelo título, {place} pelo local.',
  'Left out: {count} by title.': 'Excluídas: {count} pelo título.',
  'Left out: {count} by place.': 'Excluídas: {count} pelo local.',
  'Found##jobs': 'Encontradas',
  'Everything the job boards returned': 'Tudo o que os sites de vagas retornaram',
  'Fit##jobs that fit': 'Compatíveis',
  'Jobs with a title and place this target wants': 'Vagas com um título e um local que este alvo procura',
  'New##jobs': 'Novas',
  'Saved for the first time': 'Salvas pela primeira vez',
  'Seen before': 'Já vistas',
  'Found again, already saved': 'Encontradas de novo, já salvas',
  'Scored##jobs': 'Pontuadas',
  'Saved jobs scored by keywords': 'Vagas salvas pontuadas por palavras-chave',
  'Rated##jobs': 'Avaliadas',
  'Jobs rated by the AI model in this search': 'Vagas avaliadas pelo modelo de IA nesta busca',
  '{n} jobs could not be rated.': ['{n} vaga não pôde ser avaliada.', '{n} vagas não puderam ser avaliadas.'],
  'Started {when}, running for {time}.': 'Começou {when}, em andamento há {time}.',
  'Started {when}.': 'Começou {when}.',
  'Started {when}, stopped after {time}.': 'Começou {when}, parou após {time}.',
  'Started {when}, took {time}.': 'Começou {when}, levou {time}.',
  'Reading the job boards': 'Lendo os sites de vagas',
  '{done} of {total} done, {n} jobs so far': [
    '{done} de {total} prontos, {n} vaga até agora',
    '{done} de {total} prontos, {n} vagas até agora',
  ],
  '{done} of {total} done, {n} jobs': ['{done} de {total} prontos, {n} vaga', '{done} de {total} prontos, {n} vagas'],
  'Keeping what fits each target and rating it': 'Guardando o que combina com cada alvo e avaliando',
  'Scoring and rating your saved jobs': 'Pontuando e avaliando suas vagas salvas',
  '{done} of {n} targets done': ['{done} de {n} alvo pronto', '{done} de {n} alvos prontos'],
  'Finish##last stage': 'Fim',
  Finished: 'Concluída',
  'The search failed': 'A busca falhou',
  'Searches for your own browsing, newest jobs first. With the Job matches extension installed, every results page you open is read and saved, and jobs you have already seen are marked. Alt+Shift+N opens the next search, Alt+Shift+A starts auto-advance on the page (any key or click pauses it).':
    'Buscas para a sua própria navegação, com as vagas mais novas primeiro. Com a extensão do Job matches instalada, cada página de resultados que você abre é lida e salva, e as vagas que você já viu ficam marcadas. Alt+Shift+N abre a próxima busca, Alt+Shift+A inicia o avanço automático na página (qualquer tecla ou clique pausa).',
  '{done} of {total} opened today {clear}': '{done} de {total} abertos hoje {clear}',
  Clear: 'Limpar',

  // Target jobs and Stats
  'Remote or in an office': 'Remoto ou no escritório',
  'Remote only': 'Só remoto',
  'In an office only': 'Só no escritório',
  Name: 'Nome',
  'Job titles to keep': 'Títulos de vaga a manter',
  'Useful keywords': 'Palavras-chave úteis',
  'Skip titles containing': 'Descartar títulos que contenham',
  'Search words': 'Palavras de busca',
  'Spanish search words': 'Palavras de busca em espanhol',
  'This target is in your searches.': 'Este alvo está nas suas buscas.',
  'This target is paused: searches leave it out until you press Resume.':
    'Este alvo está em pausa: as buscas o deixam de fora até você pressionar Retomar.',
  'The chosen target job': 'A vaga-alvo escolhida',
  'Save target': 'Salvar alvo',
  'Not saved': 'Não salvo',
  'Leave this target without saving your changes?': 'Sair deste alvo sem salvar suas alterações?',
  '"{name}" is back in your searches': '"{name}" voltou às suas buscas',
  '"{name}" paused': '"{name}" em pausa',
  'No jobs found yet': 'Nenhuma vaga encontrada ainda',
  '{n} to review': '{n} novas',
  '{n} shortlisted': '{n} escolhidas',
  '{n} applied': '{n} enviadas',
  'Leave it out of searches. Its jobs and settings are kept.':
    'Deixe-o fora das buscas. Suas vagas e ajustes são mantidos.',
  'Include it in searches again': 'Incluir de novo nas buscas',
  Pause: 'Pausar',
  'No target jobs yet. Describe the first one and save it.': 'Ainda não há vagas-alvo. Descreva a primeira e salve.',
  'Every target is paused, so searches have nothing to look for.':
    'Todos os alvos estão em pausa, então as buscas não têm o que procurar.',
  'Paused ({n})': 'Em pausa ({n})',
  'Delete "{name}"? Jobs already found are kept but lose their ranking for this target.':
    'Excluir "{name}"? As vagas já encontradas são mantidas, mas perdem a classificação para este alvo.',
  'Target deleted': 'Alvo excluído',
  'For example: Frontend or full-stack developer, React and TypeScript, mid-level or senior.':
    'Por exemplo: desenvolvedor frontend ou full stack, React e TypeScript, pleno ou sênior.',
  'Name this target job': 'Dê um nome a esta vaga-alvo',
  'Suggest search settings': 'Sugerir ajustes de busca',
  'Suggestions filled in. Review them, then save': 'Sugestões preenchidas. Revise e depois salve',
  'Paste the answer here': 'Cole a resposta aqui',
  'The answer of the other AI': 'A resposta da outra IA',
  'Copy the prompt': 'Copiar o prompt',
  'Use this answer': 'Usar esta resposta',
  'Prompt copied. Paste it into your AI chat': 'Prompt copiado. Cole no seu chat de IA',
  'Copying was blocked. Select all and copy it by hand.':
    'O navegador não deixou copiar. Selecione tudo e copie à mão.',
  'Thinking...': 'Pensando...',
  'For example: also search for project lead roles, or drop everything about sales.':
    'Por exemplo: busque também vagas de líder de projeto, ou tire tudo sobre vendas.',
  'Suggest changes': 'Sugerir alterações',
  'Add Spanish terms': 'Adicionar termos em espanhol',
  '{field}: "{from}" to "{to}"': '{field}: de "{from}" para "{to}"',
  '{field}: added {added}; removed {removed}': '{field}: adicionado {added}; removido {removed}',
  '{field}: added {added}': '{field}: adicionado {added}',
  '{field}: removed {removed}': '{field}: removido {removed}',
  'Suggested changes, not saved yet': 'Alterações sugeridas, ainda não salvas',
  'The AI did not suggest any changes.': 'A IA não sugeriu nenhuma alteração.',
  'Target saved': 'Alvo salvo',
  '{n} of {most}': '{n} de {most}',
  'Let a model write the lists for you. It never changes where you can work, and nothing is saved until you press Save target.':
    'Deixe um modelo escrever as listas para você. Ele nunca muda onde você pode trabalhar, e nada é salvo até você pressionar Salvar alvo.',
  'The first two need an everyday model. {link}. Another AI works without one.':
    'As duas primeiras precisam de um modelo do dia a dia. {link}. Outra IA funciona sem ele.',
  'Start from a description': 'Começar por uma descrição',
  'The job you want, in your words': 'A vaga que você quer, com suas palavras',
  'Fills in the name, job titles, search words and keywords.':
    'Preenche o nome, os títulos de vaga, as palavras de busca e as palavras-chave.',
  'Ask for a change': 'Pedir uma alteração',
  'What should change?': 'O que deve mudar?',
  'Changes job titles, keywords and search words. You see what changed and can undo it.':
    'Altera títulos de vaga, palavras-chave e palavras de busca. Você vê o que mudou e pode desfazer.',
  'Use another AI': 'Usar outra IA',
  'The prompt holds your description, your CV without name or contact details, and the rules for the answer. Paste it into any AI chat and bring the answer back.':
    'O prompt leva sua descrição, seu currículo sem nome nem dados de contato, e as regras para a resposta. Cole em qualquer chat de IA e traga a resposta.',
  'Fills in the name and the lists. You review them before saving.':
    'Preenche o nome e as listas. Você revisa antes de salvar.',
  'One item per line. The boards are asked for the search words; a job that comes back is kept when its title holds one of your job titles.':
    'Um item por linha. Os sites são consultados com as palavras de busca; uma vaga que volta é mantida quando o título dela contém um dos seus títulos de vaga.',
  'Jobs to keep': 'Vagas a manter',
  'In English and Spanish. Short works best: "full stack", "analista funcional".':
    'Em inglês e em espanhol. O curto funciona melhor: "full stack", "analista funcional".',
  'A job with one of these in its title is dropped.': 'Uma vaga com uma destas no título é descartada.',
  'Words to search with': 'Palavras para buscar',
  'In English, general words such as "developer". For the international boards, LinkedIn, Indeed and Get on Board.':
    'Em inglês, palavras gerais como "developer". Para os sites internacionais, LinkedIn, Indeed e Get on Board.',
  'Such as "desarrollador", and names Spanish ads use as they are, such as "full stack". The only words Computrabajo and Bumeran get.':
    'Como "desarrollador", e nomes que os anúncios em espanhol usam tal como são, como "full stack". São as únicas palavras que o Computrabajo e o Bumeran recebem.',
  'What ranks higher': 'O que sobe na ordem',
  'Jobs that mention these rank higher.': 'As vagas que as mencionam ficam mais acima.',
  'Jobs outside these rules are dropped, however well they match.':
    'As vagas fora destas regras são descartadas, por mais compatíveis que sejam.',
  'Work type': 'Tipo de trabalho',
  'Keep remote jobs that do not say where they are open to':
    'Manter vagas remotas que não dizem para quais lugares estão abertas',
  'Office jobs': 'Vagas de escritório',
  'Cities you can work in': 'Cidades onde você pode trabalhar',
  'One per line.': 'Uma por linha.',
  'Remote jobs': 'Vagas remotas',
  'Regions you can work from': 'Regiões de onde você pode trabalhar',
  'One per line, such as a country or LATAM. Europe and Brazil also bring office jobs you would move for, when they score 75 or more.':
    'Uma por linha, como um país ou LATAM. Europe e Brazil também trazem vagas de escritório pelas quais você se mudaria, quando a pontuação é 75 ou mais.',
  'Write it with AI': 'Escrever com IA',
  'What to search for': 'O que buscar',
  'Where you can work': 'Onde você pode trabalhar',
  Sections: 'Seções',
  'Delete this target': 'Excluir este alvo',
  'A new target joins your searches as soon as it is saved.': 'Um alvo novo entra nas suas buscas assim que é salvo.',
  'Your target jobs': 'Suas vagas-alvo',
  Add: 'Adicionar',
  'Preferred keywords': 'Palavras-chave preferidas',
  'Your CV skills': 'Habilidades do seu currículo',
  'How new': 'Quão nova',
  Location: 'Localização',
  'In a digest': 'Em um resumo',
  Searches: 'Buscas',
  'Order by searches': 'Ordenar por buscas',
  Returned: 'Retornadas',
  'Order by returned': 'Ordenar por retornadas',
  Kept: 'Mantidas',
  'Order by kept': 'Ordenar por mantidas',
  'Kept %': '% mantido',
  'Order by kept %': 'Ordenar por % mantido',
  New: 'Novas',
  'Order by new': 'Ordenar por novas',
  'Order by interested': 'Ordenar por "Interessa"',
  'Order by applied': 'Ordenar por candidaturas enviadas',
  'Order by skipped': 'Ordenar por descartadas',
  Good: 'Boa',
  'Order by good match': 'Ordenar por boa compatibilidade',
  Poor: 'Baixa',
  'Order by poor match': 'Ordenar por baixa compatibilidade',
  'Avg score': 'Pontuação média',
  'Order by avg score': 'Ordenar por pontuação média',
  'Search word': 'Palavra de busca',
  'Order by search word': 'Ordenar por palavra de busca',
  Board: 'Site',
  'Order by board': 'Ordenar por site',
  'Returns nothing': 'Não retorna nada',
  'Nothing kept': 'Nada mantido',
  'Mostly turned down': 'Quase tudo recusado',
  'Brought jobs you liked': 'Trouxe vagas que você gostou',
  'Not searched lately': 'Sem buscas recentes',
  '{n} blocked##searches': ['{n} bloqueada', '{n} bloqueadas'],
  '{n} failed##searches': ['{n} falhou', '{n} falharam'],
  '{n} without jobs##searches': ['{n} sem vagas', '{n} sem vagas'],
  'All {n} worked##searches': ['A única funcionou', 'As {n} funcionaram'],
  '{ok} of {runs} worked': '{ok} de {runs} funcionaram',
  'Find a word': 'Buscar uma palavra',
  'All boards': 'Todos os sites',
  'Which words': 'Quais palavras',
  'All words': 'Todas as palavras',
  'Candidates to drop': 'Candidatas a remover',
  '{n} rows': ['{n} linha', '{n} linhas'],
  'No word matches. Change what is chosen above.': 'Nenhuma palavra corresponde. Mude o que está escolhido acima.',
  'No searches recorded per word yet. They are counted from the next search.':
    'Ainda não há buscas registradas por palavra. Elas são contadas a partir da próxima busca.',
  'Whole feed, no word': 'Feed completo, sem palavra',
  'Returned is what the board answered, and Kept what one of your targets matched. A word searched many times with nothing kept, or with mostly Skipped and Poor match, is a candidate to drop.':
    'Retornadas é o que o site respondeu, e Mantidas o que correspondeu a um dos seus alvos. Uma palavra buscada muitas vezes sem nada mantido, ou com quase tudo Descartada e Baixa compatibilidade, é candidata a remover.',
  'Learn from my ratings': 'Aprender com minhas avaliações',
  'Back to the default weights': 'Voltar aos pesos padrão',
  'Weights updated and jobs re-scored': 'Pesos atualizados e vagas pontuadas de novo',
  'Default weights restored': 'Pesos padrão restaurados',
  '{have} of {needed} needed': '{have} de {needed} necessárias',
  'The keyword score is built from five parts that share 100 points. Drag a bar to make a part count more or less; the others make room.':
    'A pontuação por palavras-chave é formada por cinco partes que dividem 100 pontos. Arraste uma barra para que uma parte pese mais ou menos; as outras se ajustam.',
  'Save weights': 'Salvar pesos',
  'You set these weights on {date}. The mark on each bar is the default.':
    'Você definiu estes pesos em {date}. A marca em cada barra é o padrão.',
  'Learn them from your ratings': 'Aprender com suas avaliações',
  'The app can set the weights for you, from what sets apart the jobs you liked (rated a good match, or marked interested or applied) and the ones you turned down (poor match, or skipped). This replaces the weights above.':
    'O app pode ajustar os pesos para você, a partir do que diferencia as vagas que você gostou (avaliadas como boa compatibilidade, ou marcadas como Interessa ou Enviada) das que você recusou (baixa compatibilidade, ou descartadas). Isso substitui os pesos acima.',
  'The keyword score uses the weights you set on {date}.':
    'A pontuação por palavras-chave usa os pesos que você definiu em {date}.',
  'Jobs you liked': 'Vagas que você gostou',
  'Jobs you turned down': 'Vagas que você recusou',
  'Part of the score': 'Parte da pontuação',
  Default: 'Padrão',
  'In use': 'Em uso',
  'Learned {date} from {liked} liked and {turnedDown} turned-down jobs. The mark on each bar is the default.':
    'Aprendido em {date} com {liked} vagas que você gostou e {turnedDown} recusadas. A marca em cada barra é o padrão.',
  'The default weights are in use.': 'Os pesos padrão estão em uso.',
  'How each board’s last {n} searches went and what they found, then every job a target kept from it and what you did with it.':
    [
      'Como foi a última busca de cada site e o que ela encontrou, e depois cada vaga que um alvo manteve dele e o que você fez com ela.',
      'Como foram as últimas {n} buscas de cada site e o que elas encontraram, e depois cada vaga que um alvo manteve dele e o que você fez com ela.',
    ],
  'A board that never brings an Interested may be worth switching off in Settings.':
    'Um site que nunca traz um "Interessa" talvez valha desligar em Configurações.',
  'No finished searches yet.': 'Ainda não há buscas concluídas.',
  'Last searches': 'Últimas buscas',
  Found: 'Encontradas',
  'The jobs each target kept, and what you did with them. A job kept by two targets counts for both.':
    'As vagas que cada alvo manteve, e o que você fez com elas. Uma vaga mantida por dois alvos conta para os dois.',
  'Nothing kept yet.': 'Nada mantido ainda.',
  'On your shortlist': 'Em Escolhidas',
  'Not decided yet': 'Sem decisão ainda',
  '{board} brought {kept} of the {n} jobs kept, and {applied} of your {applications}.': [
    '{board} trouxe {kept} de {n} vaga mantida, e {applied} das suas {applications}.',
    '{board} trouxe {kept} das {n} vagas mantidas, e {applied} das suas {applications}.',
  ],
  '{n} applications': ['{n} candidatura', '{n} candidaturas'],
  '{board} brought {kept} of the {n} jobs kept.': [
    '{board} trouxe {kept} de {n} vaga mantida.',
    '{board} trouxe {kept} das {n} vagas mantidas.',
  ],
  'See boards': 'Ver sites',
  '{boards} kept {n} jobs and none made your shortlist.': [
    '{boards}: {n} vaga mantida e nenhuma chegou a Escolhidas.',
    '{boards}: {n} vagas mantidas e nenhuma chegou a Escolhidas.',
  ],
  '{board} was blocked or failed in {bad} of its last {n} searches.': [
    '{board} foi bloqueado ou falhou na sua última busca.',
    '{board} foi bloqueado ou falhou em {bad} das suas últimas {n} buscas.',
  ],
  '{n} search words are candidates to drop: nothing kept, or mostly jobs you turned down.': [
    '{n} palavra de busca é candidata a remover: nada mantido, ou quase só vagas que você recusou.',
    '{n} palavras de busca são candidatas a remover: nada mantido, ou quase só vagas que você recusou.',
  ],
  'See them': 'Ver',
  'The keyword score uses weights learned from your ratings on {date}.':
    'A pontuação por palavras-chave usa pesos aprendidos com suas avaliações em {date}.',
  'You have rated enough jobs for the app to learn what you like.':
    'Você já avaliou vagas suficientes para o app aprender do que você gosta.',
  'Learning from your ratings needs {liked} more liked and {turnedDown} more turned-down jobs.':
    'Para aprender com suas avaliações faltam {liked} vagas que você goste e {turnedDown} recusadas.',
  'Learning from your ratings needs {n} more liked jobs.': [
    'Para aprender com suas avaliações falta mais {n} vaga que você goste.',
    'Para aprender com suas avaliações faltam mais {n} vagas que você goste.',
  ],
  'Learning from your ratings needs {n} more turned-down jobs.': [
    'Para aprender com suas avaliações falta mais {n} vaga recusada.',
    'Para aprender com suas avaliações faltam mais {n} vagas recusadas.',
  ],
  'See learning': 'Ver aprendizado',
  'Learn now': 'Aprender agora',
  'Nothing to count yet': 'Nada para contar ainda',
  'Run a search. The jobs your targets keep, and what you do with them, are counted here.':
    'Faça uma busca. As vagas que seus alvos mantêm, e o que você faz com elas, são contadas aqui.',
  '{n} jobs kept so far': ['{n} vaga mantida até agora', '{n} vagas mantidas até agora'],
  'Worth a look': 'Vale a pena olhar',
  Overview: 'Visão geral',
  Boards: 'Sites',
  Targets: 'Alvos',
  Learning: 'Aprendizado',
  Views: 'Visualizações',
  'Board results cover the last {n} searches': [
    'Os resultados por site cobrem a última busca',
    'Os resultados por site cobrem as últimas {n} buscas',
  ],
  'Resume##a paused target': 'Retomar',

  // Your CV
  'Job##kind of experience': 'Emprego',
  Freelance: 'Freelance',
  Project: 'Projeto',
  Teaching: 'Ensino',
  Internship: 'Estágio',
  Other: 'Outro',
  'Studying now': 'Em andamento',
  Paused: 'Em pausa',
  'Your details': 'Seus dados',
  Experience: 'Experiência',
  Education: 'Formação',
  'Skill group': 'Grupo de habilidades',
  Language: 'Idioma',
  name: 'nome',
  'city and country': 'cidade e país',
  headline: 'título',
  email: 'e-mail',
  phone: 'telefone',
  'company or client': 'empresa ou cliente',
  role: 'cargo',
  'start date': 'data de início',
  'end date': 'data de término',
  'what you did': 'o que você fez',
  where: 'onde',
  'degree or course': 'diploma ou curso',
  'group name': 'nome do grupo',
  skills: 'habilidades',
  language: 'idioma',
  level: 'nível',
  '{section} {number}': '{section} {number}',
  missing: 'falta',
  '{where}: {problem}': '{where}: {problem}',
  '{where}, {field}: {problem}': '{where}, {field}: {problem}',
  '{name} could not be opened': 'Não foi possível abrir {name}',
  'now##end date': 'atual',
  'No dates yet': 'Ainda sem datas',
  'Pasted text': 'Texto colado',
  'Pictures are not used while your contact details are kept from the model, because the app cannot check a picture for them. You can change that under Privacy in settings.':
    'Imagens não são usadas enquanto seus dados de contato ficam ocultos do modelo, porque o app não consegue verificar se uma imagem os contém. Você pode mudar isso em Privacidade, nas configurações.',
  'Pictures are off while your contact details are kept from the model (Settings, Privacy).':
    'As imagens ficam desativadas enquanto seus dados de contato estão ocultos do modelo (Configurações, Privacidade).',
  '{model} cannot read pictures. Paste the text instead.': '{model} não lê imagens. Cole o texto.',
  'This model cannot read pictures.': 'Este modelo não lê imagens.',
  'Pictures work too.': 'Imagens também funcionam.',
  'It reads pictures too.': 'Também lê imagens.',
  'Whether it reads pictures is not checked yet: the first picture you add will tell.':
    'Ainda não foi verificado se ele lê imagens: a primeira que você adicionar vai mostrar.',
  'This file is too large (over {size} MB).': 'Este arquivo é grande demais (mais de {size} MB).',
  'Your message': 'Sua mensagem',
  Send: 'Enviar',
  'Send (Enter)': 'Enviar (Enter)',
  'https://… then press Enter': 'https://… e pressione Enter',
  'Link to add': 'Link para adicionar',
  'Reading…': 'Lendo…',
  Picture: 'Imagem',
  '{n} characters read': ['{n} caractere lido', '{n} caracteres lidos'],
  'Remove {name}': 'Remover {name}',
  Remove: 'Remover',
  'Add a model in settings to chat': 'Adicione um modelo nas configurações para conversar',
  'Answer, or say what to change': 'Responda, ou diga o que mudar',
  'Tell it about your work, or add a CV': 'Conte sobre o seu trabalho, ou adicione um currículo',
  'Add a new job': 'Adicionar um novo emprego',
  'Add a course or project': 'Adicionar um curso ou projeto',
  'Add a document': 'Adicionar um documento',
  'Tighten my descriptions': 'Enxugar minhas descrições',
  'Set up a job search': 'Criar uma busca de vagas',
  'Change a job search': 'Mudar uma busca de vagas',
  'Add a CV as PDF': 'Adicionar um currículo em PDF',
  'Add a link': 'Adicionar um link',
  'Write it from scratch': 'Escrever do zero',
  '{list} and {n} more': '{list} e mais {n}',
  'Job search: {name}': 'Busca de vagas: {name}',
  'Keeps jobs whose title has:': 'Mantém vagas cujo título tem:',
  'Searches the boards for:': 'Busca nos sites:',
  'Good signs in a posting:': 'Bons sinais em um anúncio:',
  'Drops titles with:': 'Descarta títulos com:',
  'Saved. It looks in the same places as "{name}". {review}.':
    'Salvo. Busca nos mesmos lugares que "{name}". {review}.',
  'Review it in Target jobs': 'Revise em Vagas-alvo',
  'Saving...': 'Salvando...',
  'Save this job search': 'Salvar esta busca de vagas',
  'Nothing is searched until you run a search.': 'Nada é buscado até você iniciar uma busca.',
  'To build or change it by chatting, {link}. You can still edit the profile by hand.':
    'Para criar ou alterar conversando, {link}. Você ainda pode editar o perfil à mão.',
  'add a model in settings': 'adicione um modelo nas configurações',
  'What is new in your work?': 'O que há de novo no seu trabalho?',
  'Let’s build your profile': 'Vamos montar seu perfil',
  'Tell it what changed, or add a document. It updates the profile beside this chat, and you save when it looks right.':
    'Conte o que mudou, ou adicione um documento. Ele atualiza o perfil ao lado desta conversa, e você salva quando estiver bom.',
  'Add an old CV, a link or a few notes. It writes the profile, then asks about one missing thing at a time.':
    'Adicione um currículo antigo, um link ou algumas notas. Ele escreve o perfil e depois pergunta o que falta, uma coisa por vez.',
  Assistant: 'Assistente',
  You: 'Você',
  'A job search could not be drafted: {problem}': 'Não foi possível preparar uma busca de vagas: {problem}',
  'Reading and updating your profile. This can take a minute.': 'Lendo e atualizando seu perfil. Pode levar um minuto.',
  'Those pictures are too large to send together. Remove some and add them in a second round.':
    'Essas imagens são grandes demais para enviar juntas. Remova algumas e adicione-as em uma segunda rodada.',
  '+ Add': '+ Adicionar',
  'Nothing here yet.': 'Ainda não há nada aqui.',
  Started: 'Início',
  '2021-03 or 2021': '2021-03 ou 2021',
  Ended: 'Término',
  'Empty if still going on': 'Vazio se ainda continua',
  'Saved {date}': 'Salvo em {date}',
  'Nothing saved yet': 'Nada salvo ainda',
  'Profile saved': 'Perfil salvo',
  'Save profile': 'Salvar perfil',
  'Go back to your saved profile': 'Voltar ao seu perfil salvo',
  'Clear the profile': 'Limpar o perfil',
  'Undo changes': 'Desfazer alterações',
  'Or paste the JSON here': 'Ou cole o JSON aqui',
  'CV JSON': 'JSON do currículo',
  'That is not valid JSON. Check for missing commas or quotes.':
    'Isso não é um JSON válido. Veja se faltam vírgulas ou aspas.',
  'CV saved': 'Currículo salvo',
  'Choose CV file': 'Escolher arquivo do currículo',
  '← Back to the profile': '← Voltar ao perfil',
  'Upload a JSON file': 'Enviar um arquivo JSON',
  'For a ready-made profile file. It replaces your saved CV at once.':
    'Para um arquivo de perfil já pronto. Substitui na hora o seu currículo salvo.',
  'JSON file': 'Arquivo JSON',
  'Save pasted CV': 'Salvar o currículo colado',
  'Expected format': 'Formato esperado',
  'Experience type: employment, freelance, project, teaching, internship or other. Education status: completed, paused or in_progress. Use null as endDate for current roles.':
    'Tipo de experiência (type): employment, freelance, project, teaching, internship ou other. Situação da formação (status): completed, paused ou in_progress. Use null como endDate nos cargos atuais.',
  'Your profile appears here.': 'Seu perfil aparece aqui.',
  'It is what jobs are rated against and what your applications are written from. You can correct every field before saving.':
    'É com ele que as vagas são avaliadas e suas candidaturas são escritas. Você pode corrigir cada campo antes de salvar.',
  'Fill it in by hand': 'Preencher à mão',
  'Still needed before it can be saved:': 'Ainda falta isto para poder salvar:',
  'Your name': 'Seu nome',
  'One line that says what you do': 'Uma linha que diga o que você faz',
  Headline: 'Título',
  'City and country': 'Cidade e país',
  Email: 'E-mail',
  Phone: 'Telefone',
  'LinkedIn or portfolio': 'LinkedIn ou portfólio',
  'The app fills in email, phone and link itself; the model never sees them.':
    'O app preenche e-mail, telefone e link sozinho; o modelo nunca os vê.',
  'New experience': 'Nova experiência',
  'Remove this experience': 'Remover esta experiência',
  Role: 'Cargo',
  'Company or client': 'Empresa ou cliente',
  Kind: 'Tipo',
  'What you did, one thing per line': 'O que você fez, uma coisa por linha',
  'New education': 'Nova formação',
  'Remove this education': 'Remover esta formação',
  'Degree or course': 'Diploma ou curso',
  Where: 'Onde',
  Status: 'Situação',
  Skills: 'Habilidades',
  Group: 'Grupo',
  'Skills, separated by commas': 'Habilidades, separadas por vírgulas',
  'Remove this group': 'Remover este grupo',
  Languages: 'Idiomas',
  'Native, C1, B2…': 'Nativo, C1, B2…',
  Level: 'Nível',
  'Remove this language': 'Remover este idioma',
  'Answers for application forms, such as expected pay, are under {answers}. {upload}.':
    'As respostas para formulários de candidatura, como a pretensão salarial, ficam em {answers}. {upload}.',
  'Upload a JSON file instead': 'Ou envie um arquivo JSON',
  Conversation: 'Conversa',
  'Add a model in Settings to chat': 'Adicione um modelo em Configurações para conversar',
  'The writing model answers here. Change it in Settings.':
    'Aqui responde o modelo de redação. Altere em Configurações.',
  'The everyday model answers here. Change it in Settings.':
    'Aqui responde o modelo do dia a dia. Altere em Configurações.',
  'No model set': 'Sem modelo',
  'Writing model: {model}': 'Modelo de redação: {model}',
  'Everyday model: {model}': 'Modelo do dia a dia: {model}',
  Profile: 'Perfil',
  'Add PDFs or pictures': 'Adicionar PDFs ou imagens',
  'Add PDFs': 'Adicionar PDFs',
  'Add a file': 'Adicionar um arquivo',
  'Add a page by its link': 'Adicionar uma página pelo link',
  'Enter to send. The app reads PDFs, links and long pasted text itself and keeps none of it.':
    'Enter para enviar. O app lê sozinho PDFs, links e textos longos colados, e não guarda nada disso.',
  'Your profile': 'Seu perfil',
  'Chat##cv': 'Conversa',
  'Finished##studies': 'Concluído',

  // Settings and Form answers
  'Models saved': 'Modelos salvos',
  'Search settings saved': 'Configurações de busca salvas',
  'Browser window saved': 'Janela do navegador salva',
  'Daily digest saved': 'Resumo diário salvo',
  'Privacy saved': 'Privacidade salva',
  'Everyday model': 'Modelo do dia a dia',
  'Writing model': 'Modelo de redação',
  'Writing model (optional)': 'Modelo de redação (opcional)',
  None: 'Nenhum',
  'No models yet. Add one below to rate jobs and use the AI helpers.':
    'Ainda não há modelos. Adicione um abaixo para avaliar vagas e usar as ajudas de IA.',
  'No everyday model is chosen, so jobs are ranked by keywords only and the AI helpers are off.':
    'Nenhum modelo do dia a dia foi escolhido, então as vagas são ordenadas só por palavras-chave e as ajudas de IA ficam desligadas.',
  'key saved': 'chave salva',
  'reads pictures': 'lê imagens',
  'no pictures': 'sem imagens',
  'Used as everyday model and writing model.': 'Usado como modelo do dia a dia e modelo de redação.',
  'Used as everyday model.': 'Usado como modelo do dia a dia.',
  'Used as writing model.': 'Usado como modelo de redação.',
  Test: 'Testar',
  Edit: 'Editar',
  'Testing...': 'Testando...',
  '{name} works ({ms} ms). It reads pictures.': '{name} funciona ({ms} ms). Lê imagens.',
  '{name} works ({ms} ms). It does not read pictures.': '{name} funciona ({ms} ms). Não lê imagens.',
  '{name} works ({ms} ms).': '{name} funciona ({ms} ms).',
  'Remove {name}? Your everyday model and writing model will become empty.':
    'Remover {name}? Seu modelo do dia a dia e seu modelo de redação ficarão vazios.',
  'Remove {name}? Your everyday model will become empty.': 'Remover {name}? Seu modelo do dia a dia ficará vazio.',
  'Remove {name}? Your writing model will become empty.': 'Remover {name}? Seu modelo de redação ficará vazio.',
  'Remove {name}?': 'Remover {name}?',
  'Model removed': 'Modelo removido',
  'Model name': 'Nome do modelo',
  'Key saved. Leave blank to keep it': 'Chave salva. Deixe em branco para mantê-la',
  'Paste your API key (leave empty for a local server)': 'Cole sua chave de API (deixe vazio para um servidor local)',
  'Model saved': 'Modelo salvo',
  'Edit {name}': 'Editar {name}',
  'Add a model': 'Adicionar um modelo',
  'Claude Code (your Claude plan)': 'Claude Code (seu plano do Claude)',
  "For a Claude plan without an API key: it answers through the Claude Code program signed in on this computer. No key is needed. Model can be haiku (fast), sonnet or opus. The app's window starts the connection by itself once the model is saved.":
    'Para um plano do Claude sem chave de API: ele responde pelo programa Claude Code conectado neste computador. Não é preciso chave. O modelo pode ser haiku (rápido), sonnet ou opus. A janela do app inicia a conexão sozinha depois que o modelo é salvo.',
  'API address': 'Endereço da API',
  Model: 'Modelo',
  'API key': 'Chave de API',
  'Stored on this computer only. It is never shown again.':
    'Fica guardada só neste computador. Nunca é mostrada de novo.',
  'Save model': 'Salvar modelo',
  Cancel: 'Cancelar',
  Models: 'Modelos',
  'Save the AI models you can use, then choose which one does each job.':
    'Salve os modelos de IA que você pode usar e depois escolha qual faz cada tarefa.',
  'Suggests search settings and rates how well jobs fit. Pick something cheap and fast.':
    'Sugere as configurações de busca e avalia a compatibilidade das vagas. Escolha um barato e rápido.',
  'Writes tailored resumes and cover letters. Without one, copy a prompt into any AI site.':
    'Escreve currículos e cartas de apresentação sob medida. Sem um, copie um prompt em qualquer site de IA.',
  'Screen for the browser window': 'Tela para a janela do navegador',
  'Second screen (or this one if there is only one)': 'Segunda tela (ou esta, se houver só uma)',
  'Main screen': 'Tela principal',
  'Leave blank to find Chrome or Chromium automatically':
    'Deixe em branco para encontrar o Chrome ou o Chromium automaticamente',
  'https://... (optional)': 'https://... (opcional)',
  'Address to open': 'Endereço para abrir',
  'Display {number}: {size} (main)': 'Tela {number}: {size} (principal)',
  'Display {number}: {size}': 'Tela {number}: {size}',
  'Detected: {screens}': 'Detectadas: {screens}',
  '{size} (main)': '{size} (principal)',
  'Screens could not be detected, so the window opens wherever the system puts it.':
    'Não foi possível detectar as telas, então a janela abre onde o sistema a colocar.',
  'Saved. Type a new one to replace it': 'Salvo. Digite um novo para substituí-lo',
  'Paste the token @BotFather gave you': 'Cole o token que o @BotFather lhe deu',
  'Filled in by "Find my chat"': 'Preenchido por "Encontrar meu chat"',
  'Chat found: {name}': 'Chat encontrado: {name}',
  'Chat found': 'Chat encontrado',
  'Test message sent': 'Mensagem de teste enviada',
  'Browser window opened': 'Janela do navegador aberta',
  'Job boards': 'Sites de vagas',
  '{board} (unavailable: {reason})': '{board} (indisponível: {reason})',
  Country: 'País',
  'Where you live. Decides which job boards can be used, which offices are near you and your currency.':
    'Onde você mora. Define quais sites podem ser usados, quais escritórios ficam perto e a sua moeda.',
  'no jobs in {country}': 'sem vagas em {country}',
  'Results per query': 'Resultados por consulta',
  'Only jobs from the last (hours)': 'Só vagas das últimas (horas)',
  'Jobs to rate with AI per target': 'Vagas a avaliar com IA por alvo',
  'Only the best-looking jobs are rated by the model. Lower this if your provider limits requests.':
    'O modelo avalia só as vagas que parecem melhores. Diminua este número se o seu provedor limita as solicitações.',
  'Result pages per search (LinkedIn and browser-based boards)':
    'Páginas de resultados por busca (LinkedIn e sites que usam o navegador)',
  'Each page has 10 to 20 jobs. More pages means slower, more polite-to-the-site searches.':
    'Cada página tem de 10 a 20 vagas. Mais páginas significa buscas mais lentas e mais cuidadosas com o site.',
  'Search words per board, per search': 'Palavras de busca por site, por busca',
  'Search words from all your targets are pooled and each board gets up to this many per search. Fewer means faster searches and less chance of a board blocking you.':
    'As palavras de busca de todos os seus alvos são reunidas e cada site recebe até esta quantidade por busca. Menos significa buscas mais rápidas e menos risco de um site bloquear você.',
  'Company job boards': 'Sites de vagas de empresas',
  'One per line, for the "Company job boards" source: greenhouse:, lever: or ashby: followed by the company name in the address of its jobs page (job-boards.greenhouse.io/gitlab is greenhouse:gitlab). Every open job there is read, not only new ones.':
    'Um por linha, para a fonte "Company job boards": greenhouse:, lever: ou ashby: seguido do nome da empresa no endereço da página de vagas dela (job-boards.greenhouse.io/gitlab é greenhouse:gitlab). Todas as vagas abertas ali são lidas, não só as novas.',
  'Browser window': 'Janela do navegador',
  'Some job boards only work in a real browser window, which opens by itself while searching.':
    'Alguns sites de vagas só funcionam em uma janela real do navegador, que abre sozinha durante a busca.',
  'Open it on': 'Abrir em',
  'Chrome or Chromium location': 'Local do Chrome ou do Chromium',
  'Keep the window open after a search finishes': 'Manter a janela aberta quando uma busca termina',
  'Open browser window': 'Abrir janela do navegador',
  'Use this to look at a site yourself, or to log in or accept cookies once.':
    'Use para olhar um site por conta própria, ou para entrar na conta ou aceitar cookies uma vez.',
  'Daily digest': 'Resumo diário',
  'The daily search sends its new matches to you on Telegram. In Telegram, message @BotFather, send /newbot and paste the token it gives you here. Then send your new bot any message and press "Find my chat".':
    'A busca diária envia as novas vagas compatíveis para você no Telegram. No Telegram, escreva para @BotFather, envie /newbot e cole aqui o token que ele der. Depois envie qualquer mensagem ao seu novo bot e pressione "Encontrar meu chat".',
  'Bot token': 'Token do bot',
  Chat: 'Chat',
  'Find my chat': 'Encontrar meu chat',
  'Send test message': 'Enviar mensagem de teste',
  'Most jobs per digest': 'Máximo de vagas por resumo',
  'Each job is its own message with buttons. The rest wait in Matches.':
    'Cada vaga é uma mensagem própria com botões. O resto espera em Vagas compatíveis.',
  'Lowest score to include': 'Pontuação mínima para incluir',
  'Jobs that score below this stay in the app and are not sent.':
    'As vagas com pontuação menor ficam no app e não são enviadas.',
  Privacy: 'Privacidade',
  'When the AI builds your profile from what you add, the app first removes emails, phone numbers and links, and fills in those fields itself. The model still sees your name, city and work history.':
    'Quando a IA monta seu perfil com o que você adiciona, o app primeiro remove e-mails, números de telefone e links, e preenche esses campos ele mesmo. O modelo ainda vê seu nome, sua cidade e seu histórico de trabalho.',
  'Let the model see my contact details': 'Permitir que o modelo veja meus dados de contato',
  'Leaving this off means more typing for you: pictures cannot be used, because the app cannot check them, and any contact detail the app misses you fill in by hand. Turn it on if you do not mind the model seeing them.':
    'Deixar desligado significa digitar mais: imagens não podem ser usadas, porque o app não consegue verificá-las, e qualquer dado de contato que o app não encontrar você preenche à mão. Ligue se não se importa que o modelo os veja.',
  Appearance: 'Aparência',
  'The frosted glass, the moving light and the springy motion ask more of the computer. Turn them down if the app feels slow or the fan starts. This is kept in this browser and applies at once.':
    'O vidro fosco, a luz em movimento e o movimento elástico exigem mais do computador. Reduza-os se o app ficar lento ou a ventoinha ligar. Isto fica guardado neste navegador e vale na hora.',
  'Visual effects': 'Efeitos visuais',
  'The language of the app. It does not change which jobs are searched or how they are matched.':
    'O idioma do app. Não muda quais vagas são buscadas nem como são comparadas.',
  Look: 'Aparência',
  'Frosted glass': 'Vidro fosco',
  'Liquid glass': 'Vidro líquido',
  'Glass, light and motion': 'Vidro, luz e movimento',
  'Glass, nothing moves': 'Vidro, nada se move',
  'Plain: no blur or light (lightest on the computer)': 'Simples: sem desfoque nem luz (o mais leve para o computador)',
  'First name': 'Nome',
  'Only needed when your full name has more than two words':
    'Só é preciso se o seu nome completo tem mais de duas palavras',
  'Last name': 'Sobrenome',
  'GitHub link': 'Link do GitHub',
  'Portfolio or website': 'Portfólio ou site',
  'English level': 'Nível de inglês',
  'For example: C2. Empty: taken from your CV': 'Por exemplo: C2. Vazio: vem do seu currículo',
  'Expected monthly pay in US dollars': 'Pretensão salarial mensal em dólares americanos',
  'Digits only, for example 1500. Questions about pay count as monthly unless they say otherwise':
    'Apenas dígitos, por exemplo 1500. As perguntas sobre salário contam como mensais, a menos que digam outra coisa',
  'Expected monthly pay in your currency ({currency})': 'Pretensão salarial mensal na sua moeda ({currency})',
  'Gross, digits only. Used when a form from your country names no currency':
    'Bruto, apenas dígitos. Usado quando um formulário do seu país não indica a moeda',
  'When you can start': 'Quando você pode começar',
  'For example: Immediately': 'Por exemplo: Immediately',
  'EU citizenship': 'Cidadania da UE',
  'For example: Italian. Mentioned in CVs and cover letters for jobs in Europe only':
    'Por exemplo: Italian. É mencionada nos currículos e nas cartas de apresentação só para vagas na Europa',
  'About you': 'Sobre você',
  'Pay and start': 'Salário e início',
  'The browser extension fills application forms with your CV’s contact details and these answers. Anything left empty here is left for you to fill in.':
    'A extensão do navegador preenche os formulários de candidatura com os dados de contato do seu currículo e estas respostas. O que ficar vazio aqui fica para você preencher.',
  'Your questions': 'Suas perguntas',
  'Includes the ones you save from a form. The everyday model recognizes other wordings of the same question.':
    'Inclui as que você salva a partir de um formulário. O modelo do dia a dia reconhece outras formas de fazer a mesma pergunta.',
  'Suggested questions': 'Perguntas sugeridas',
  'The ones that came up most in real application forms. Answer what you can; empty ones are ignored, and short answers work in both languages. Answered ones move to Your questions when you save.':
    'As que mais apareceram em formulários de candidatura reais. Responda o que puder; as vazias são ignoradas, e respostas curtas servem nos dois idiomas. As respondidas vão para Suas perguntas quando você salva.',
  'For example: LinkedIn': 'Por exemplo: LinkedIn',
  'Usually: No': 'Geralmente: No',
  'For example: UTC-3': 'Por exemplo: UTC-3',
  'Save answers': 'Salvar',
  'Countries where you can work without a visa': 'Países onde você pode trabalhar sem visto',
  'Separated by commas': 'Separados por vírgulas',
  'No saved questions yet. Add one, answer a suggested one, or save one from a form with the extension.':
    'Ainda não há perguntas salvas. Adicione uma, responda uma sugerida ou salve uma a partir de um formulário com a extensão.',
  'Question, as a form asks it': 'Pergunta, como um formulário a faz',
  Question: 'Pergunta',
  'Your answer': 'Sua resposta',
  Answer: 'Resposta',
  'Remove this question': 'Remover esta pergunta',
  'Question removed': 'Pergunta removida',
  'Find a question': 'Buscar uma pergunta',
  'Answers saved': 'Respostas salvas',
  '{count} of {total}': '{count} de {total}',
  'Add a question': 'Adicionar uma pergunta',
  'From forms in English': 'De formulários em inglês',
  'From forms in Spanish': 'De formulários em espanhol',
  'You have answered every suggested question. They are under Your questions.':
    'Você respondeu todas as perguntas sugeridas. Elas estão em Suas perguntas.',
  'Try them on a practice form: {english}, {spanish} or {tricky}. {manual}.':
    'Teste-as em um formulário de prática: {english}, {spanish} ou {tricky}. {manual}.',
  'English##practice form': 'inglês',
  'Spanish##practice form': 'espanhol',
  'tricky cases': 'casos difíceis',
  'Manual and checklist': 'Manual e lista de testes',

  // Manual and checklist (frontend/practice)
  'Starting the app': 'Iniciar o app',
  'Windows. The Linux Mint steps are at the end.': 'Windows. Os passos para Linux Mint estão no final.',
  'Start the app with "Job matches.exe".': 'Inicie o app com "Job matches.exe".',
  'App, Pages and AI models all say Running, and Open the app shows your matches.':
    'App, Pages e AI models dizem Running, e Open the app mostra suas vagas compatíveis.',
  'Open the job-parser folder and double-click "Job matches.exe".':
    'Abra a pasta job-parser e dê um duplo clique em "Job matches.exe".',
  'Wait until the three dots are green.': 'Espere até os três pontos ficarem verdes.',
  'Press Open the app. It opens in your browser.': 'Pressione Open the app. Ele abre no seu navegador.',
  'Close or minimize the window when it is in the way: it becomes an icon beside the clock and the app stays on. Click the icon to see the window again.':
    'Feche ou minimize a janela quando ela atrapalhar: ela vira um ícone ao lado do relógio e o app continua ligado. Clique no ícone para ver a janela de novo.',
  'Windows may keep the icon behind the small arrow beside the clock; drag it out to have it always in view. To have the program at hand, right-click its icon in the taskbar and pin it. Do not move the file out of the folder; use a shortcut instead. If the file is not there, run setup.ps1.':
    'O Windows pode deixar o ícone atrás da setinha ao lado do relógio; arraste-o para fora para tê-lo sempre à vista. Para ter o programa à mão, clique com o botão direito no ícone dele na barra de tarefas e fixe-o. Não tire o arquivo da pasta; use um atalho. Se o arquivo não estiver lá, execute setup.ps1.',
  'Ask the AI for a cover letter and watch the log while it writes.':
    'Peça à IA uma carta de apresentação e acompanhe o registro enquanto ela escreve.',
  'The log says "Writing a cover letter for" that job, and later that it is ready.':
    'O registro diz "Writing a cover letter for" essa vaga, e depois que ela está pronta.',
  'Open Matches': 'Abrir Vagas compatíveis',
  'Put the launcher window where you can see it next to your browser.':
    'Coloque a janela do app onde você possa vê-la ao lado do navegador.',
  'In Matches, open any job and go down to "Apply".':
    'Em Vagas compatíveis, abra qualquer vaga e desça até "Candidatar-se".',
  'Choose Cover letter only and press Write with API. The AI writes a letter for that job and saves it there; it is not sent to anyone.':
    'Escolha Só a carta de apresentação e pressione Escrever com a API. A IA escreve uma carta para essa vaga e a salva ali; ela não é enviada a ninguém.',
  'Watch the new lines in the launcher.': 'Veja as linhas novas na janela do app.',
  'Lines in red are problems. Press Copy log and paste it to Claude.':
    'As linhas em vermelho são problemas. Pressione Copy log e cole no Claude.',
  'Searches, forms and Telegram write there too. Scroll up to read older lines. The log of the last start is also saved as launcher.log in the same folder.':
    'As buscas, os formulários e o Telegram também escrevem ali. Role para cima para ler linhas anteriores. O registro da última inicialização também fica salvo como launcher.log na mesma pasta.',
  'Close the launcher window, click its icon beside the clock, then press Quit and open it again.':
    'Feche a janela do app, clique no ícone dela ao lado do relógio, depois pressione Quit e abra-a de novo.',
  'Closing leaves the app working and the icon brings the window back. After Quit the app page stops working, until you open the launcher again.':
    'Ao fechar, o app continua funcionando e o ícone traz a janela de volta. Depois de Quit a página do app para de funcionar, até você abrir a janela do app de novo.',
  'Press Stop to turn the app off and keep the window, or Quit to turn off everything. Quit is also in the menu of the icon beside the clock: right-click it. Closing the window does not stop the app.':
    'Pressione Stop para desligar o app e manter a janela, ou Quit para desligar tudo. Quit também está no menu do ícone ao lado do relógio: clique nele com o botão direito. Fechar a janela não para o app.',
  'Press Restart to turn it off and on again in one step: after an update, or when something stopped by itself.':
    'Pressione Restart para desligar e ligar de novo em um só passo: depois de uma atualização, ou quando algo parou sozinho.',
  'It asks first if a search is running. "Elsewhere" means the app was already running, for example in a terminal: the launcher leaves that copy alone.':
    'Ela pergunta antes se há uma busca em andamento. "Elsewhere" significa que o app já estava funcionando, por exemplo em um terminal: a janela do app não mexe nessa cópia.',
  'The app': 'O app',
  'About 10 minutes, on your computer.': 'Cerca de 10 minutos, no seu computador.',
  'Open a job in Matches and read why it ranks there.':
    'Abra uma vaga em Vagas compatíveis e leia por que ela está nessa posição.',
  'The reason makes sense for you, and the link opens the original posting.':
    'O motivo faz sentido para você, e o link abre o anúncio original.',
  'Start the app with its launcher and open Matches.': 'Inicie o app pela janela dele e abra Vagas compatíveis.',
  'The lists at the top hold your jobs by decision: To review (new ones), Shortlist (marked Interested) and Applied. The number beside each is how many it holds. "Just in" marks jobs found since your last visit.':
    'As listas no topo guardam suas vagas conforme sua decisão: Revisar (as novas), Escolhidas (as marcadas Interessa) e Enviada. O número ao lado de cada uma é quantas ela tem. "Acabou de chegar" marca as vagas encontradas desde sua última visita.',
  'To find a job you remember, type part of its title, company or place in the search box. Esc clears it.':
    'Para encontrar uma vaga de que você se lembra, digite parte do título, da empresa ou do lugar na caixa de busca. Esc a limpa.',
  'Pick a target and an order at the top: Best match first, Newest first, Pay in USD/EUR first, or Remote first.':
    'Escolha um alvo e uma ordem no topo: Melhores primeiro, Mais recentes primeiro, USD/EUR primeiro ou Remotas primeiro.',
  'Press a job. Its details open with your decision at the top, then the main facts, "Why it ranks here", the description, and the steps to apply.':
    'Pressione uma vaga. Os detalhes abrem com sua decisão no topo, depois os dados principais, "Por que está nesta posição", a descrição e os passos para se candidatar.',
  'Press Next and Previous, or the up and down arrow keys in the list, to go through the jobs one by one.':
    'Pressione Próxima e Anterior, ou as setas para cima e para baixo do teclado na lista, para percorrer as vagas uma a uma.',
  'Keyboard: the down arrow or J opens the next job and the up arrow or K the previous one (click in the job text first and the arrows scroll it instead), I marks it Interested, S skips it, and / jumps to the search box. The keys do nothing while you type in a box.':
    'Teclado: a seta para baixo ou J abre a próxima vaga e a seta para cima ou K a anterior (se antes você clicar no texto da vaga, as setas o rolam), I marca Interessa, S a descarta e / pula para a caixa de busca. As teclas não fazem nada enquanto você digita em uma caixa.',
  'Press "Open the original posting" to see it on its site.':
    'Pressione "Abrir o anúncio original" para vê-lo no site dele.',
  'The score goes from 0 to 100. It mixes keywords from your target and CV with how well the everyday model thinks you fit. Old jobs move to Archived; choose it under More, beside the lists, to see them.':
    'A pontuação vai de 0 a 100. Ela combina palavras-chave do seu alvo e do seu currículo com o quanto o modelo do dia a dia acha que você é compatível. As vagas antigas vão para Arquivada; escolha-a em Mais, ao lado das listas, para vê-las.',
  'Add a job you found yourself by pasting its link.':
    'Adicione uma vaga que você mesmo encontrou colando o link dela.',
  'The details are right, and after saving it opens with a score and the Interested mark.':
    'Os detalhes estão certos, e ao salvar ela abre com uma pontuação e a marca Interessa.',
  'In Matches, press "Add a job from a link" at the top.':
    'Em Vagas compatíveis, pressione "Adicionar vaga por link" no topo.',
  'Paste the link of a job you found anywhere. You can paste several, one per line. Press Read.':
    'Cole o link de uma vaga que você encontrou em qualquer lugar. Você pode colar vários, um por linha. Pressione Ler.',
  'Check the title, company, place and the rest, and correct what is wrong. Read any notice above them: it tells you if the job looks repeated, old or outside your places.':
    'Confira o título, a empresa, o lugar e o resto, e corrija o que estiver errado. Leia qualquer aviso que apareça acima: ele diz se a vaga parece repetida, antiga ou fora dos seus lugares.',
  'Press Save and rate. The job opens with its score, marked as Interested.':
    'Pressione Salvar e avaliar. A vaga abre com sua pontuação, marcada Interessa.',
  'Some sites, such as Indeed, block automatic reading. Then open the page, select all its text, copy it, paste it in the box and press Read this text. Jobs you add are always kept, even if no target asks for them.':
    'Alguns sites, como o Indeed, bloqueiam a leitura automática. Nesse caso abra a página, selecione todo o texto, copie, cole na caixa e pressione Ler este texto. As vagas que você adiciona são sempre mantidas, mesmo que nenhum alvo as peça.',
  'Mark one job Good match and another Poor match, then reload the page.':
    'Marque uma vaga como Boa compatibilidade e outra como Baixa compatibilidade, depois recarregue a página.',
  'Both marks are still there. Rate for real: the app learns after 10 of each.':
    'As duas marcas continuam lá. Avalie de verdade: o app aprende depois de 10 de cada.',
  'Open a job in Matches.': 'Abra uma vaga em Vagas compatíveis.',
  'At the top of the job, press Interested, Applied or Skipped to say what you will do with it.':
    'No topo da vaga, pressione Interessa, Enviada ou Descartada para dizer o que você fará com ela.',
  'Press Good match or Poor match to say whether the app was right to show it. Press it again to take it off.':
    'Pressione Boa compatibilidade ou Baixa compatibilidade para dizer se o app acertou ao mostrá-la. Pressione de novo para tirar.',
  'Write anything you want to remember in the notes; they save when you click elsewhere.':
    'Escreva nas notas o que quiser lembrar; elas são salvas quando você clica em outro lugar.',
  'Interested puts the job in the extension’s list. Skipped hides it and opens the next job; press Undo in the corner if it was a mistake. A job you mark moves to its list and stays open; Next goes on from where it was. To see skipped jobs, choose Skipped under More.':
    'Interessa põe a vaga na lista da extensão. Descartada a esconde e abre a próxima vaga; pressione Desfazer no canto se foi um engano. Uma vaga que você marca vai para a lista dela e continua aberta; Próxima segue de onde ela estava. Para ver as vagas descartadas, escolha Descartada em Mais.',
  'Have the AI write a CV and a cover letter for a job you like.':
    'Peça à IA que escreva um currículo e uma carta de apresentação para uma vaga de que você goste.',
  'Both appear below the button in under a minute and say nothing untrue about you.':
    'Os dois aparecem abaixo do botão em menos de um minuto e não dizem nada falso sobre você.',
  'In Matches, open the job and go down to "Apply".': 'Em Vagas compatíveis, abra a vaga e desça até "Candidatar-se".',
  'Choose what to write: Resume and cover letter, Resume only, or Cover letter only.':
    'Escolha o que escrever: Currículo e carta de apresentação, Só o currículo ou Só a carta de apresentação.',
  'Press Write with API and wait. The AI adapts your CV to the job and writes a letter. Both appear in step 2, ready to download as PDF, and stay saved with the job.':
    'Pressione Escrever com a API e espere. A IA adapta seu currículo à vaga e escreve uma carta. Os dois aparecem no passo 2, prontos para baixar em PDF, e ficam salvos com a vaga.',
  'Copy prompt, under "Other ways", does the same without using your model: it copies your CV and the job so you can paste them into any AI site.':
    'Copiar prompt, em "Outras formas", faz o mesmo sem usar seu modelo: copia seu currículo e a vaga para você colar em qualquer site de IA.',
  'Download both as PDF files and open them.': 'Baixe os dois como arquivos PDF e abra-os.',
  'They are in your Downloads folder, named after you and the company, and look ready to send.':
    'Estão na sua pasta Downloads, com seu nome e o da empresa, e parecem prontos para enviar.',
  'In Matches, open a job that already has a CV or a letter written and go down to "Apply".':
    'Em Vagas compatíveis, abra uma vaga que já tenha um currículo ou uma carta escritos e desça até "Candidatar-se".',
  'Press Download resume PDF or Download cover letter PDF. Each takes a few seconds.':
    'Pressione Baixar o currículo em PDF ou Baixar a carta em PDF. Cada um leva alguns segundos.',
  'Open the files from your browser’s downloads and read them before sending.':
    'Abra os arquivos pelos downloads do navegador e leia-os antes de enviar.',
  'Those buttons give you the newest version. To get an older one, open it in the list below them and press its own Download PDF.':
    'Esses botões dão a versão mais nova. Para obter uma anterior, abra-a na lista abaixo deles e pressione o Baixar PDF dela.',
  'Check your four active targets: job titles, words to skip, and regions.':
    'Confira seus quatro alvos ativos: títulos de vaga, palavras a ignorar e regiões.',
  'They describe jobs you would take, and the regions are the ones you can work from.':
    'Eles descrevem vagas que você aceitaria, e as regiões são aquelas de onde você pode trabalhar.',
  'Open Target jobs': 'Abrir Vagas-alvo',
  'Open Target jobs and pick one in the list on the left. It opens on the right.':
    'Abra Vagas-alvo e escolha um na lista à esquerda. Ele abre à direita.',
  'Under "What to search for", change the lists by hand, one item per line. "Job titles to keep" decides which jobs stay; "Search words" are what the boards are asked for. "Where you can work" has the places.':
    'Em "O que buscar", altere as listas à mão, um item por linha. "Títulos de vaga a manter" decide quais vagas ficam; "Palavras de busca" é o que se pede aos sites. "Onde você pode trabalhar" tem os lugares.',
  'Or open "Write it with AI", write what you want in "What should change?", press Suggest changes, and review what it lists. Undo takes it back.':
    'Ou abra "Escrever com IA", escreva o que você quer em "O que deve mudar?", pressione Sugerir alterações e revise o que ela lista. Desfazer volta atrás.',
  'Press Save target at the top, or Ctrl+S. Nothing changes before that; "Not saved" beside the button tells you.':
    'Pressione Salvar alvo no topo, ou Ctrl+S. Nada muda antes disso; "Não salvo" ao lado do botão avisa você.',
  'To pause a target, press Pause beside it in the list; paused ones wait under "Paused" with their settings kept, and Resume brings one back. Each target shows how many of its jobs wait in your lists. "Delete this target" is at the bottom of the open target. To start a new one, press Add, describe it, press Suggest search settings, and save. With no model, or to use an AI chat of your own, press Copy the prompt, paste it there, paste its answer back and press Use this answer.':
    'Para pausar um alvo, pressione Pausar ao lado dele na lista; os pausados esperam em "Em pausa" com seus ajustes mantidos, e Retomar o traz de volta. Cada alvo mostra quantas das suas vagas esperam nas suas listas. "Excluir este alvo" fica no fim do alvo aberto. Para começar um novo, pressione Adicionar, descreva-o, pressione Sugerir ajustes de busca e salve. Sem modelo, ou para usar um chat de IA seu, pressione Copiar o prompt, cole lá, cole a resposta de volta e pressione Usar esta resposta.',
  'Add something new to your CV with AI: paste a few lines about a course or a project, answer one question, and check the result.':
    'Adicione algo novo ao seu currículo com IA: cole algumas linhas sobre um curso ou um projeto, responda a uma pergunta e confira o resultado.',
  'Only what you gave it was added, your other entries are unchanged, and your email and phone are still right. Press Undo changes if you were only trying it.':
    'Só foi adicionado o que você deu, suas outras entradas não mudaram, e seu e-mail e seu telefone continuam certos. Pressione Desfazer alterações se você estava só testando.',
  'Open Your CV': 'Abrir Seu currículo',
  'Open Your CV. The chat is on the left and your profile on the right; on a narrow screen the Profile and Chat buttons switch between them.':
    'Abra Seu currículo. O chat fica à esquerda e seu perfil à direita; em uma tela estreita os botões Perfil e Chat alternam entre os dois.',
  'Add what you have in the message box: Add a file for a PDF, Add a link for a page, or paste. A pasted link or a long pasted text becomes an attachment that shows how much was read, or what went wrong. You can also drop files on the chat.':
    'Adicione o que você tiver na caixa de mensagem: Adicionar um arquivo para um PDF, Adicionar um link para uma página, ou cole. Um link colado ou um texto longo colado vira um anexo que mostra quanto foi lido, ou o que deu errado. Você também pode soltar arquivos sobre o chat.',
  'Write a message or just press the arrow (Enter sends, Shift+Enter starts a new line). The assistant answers in the chat and the profile beside it changes. The top of the chat names the model that answers.':
    'Escreva uma mensagem ou só pressione a seta (Enter envia, Shift+Enter começa uma linha nova). O assistente responde no chat e o perfil ao lado muda. O topo do chat mostra o nome do modelo que responde.',
  'Answer its questions one at a time, or write "skip". You can also ask for changes, such as "add my new job at…".':
    'Responda às perguntas uma de cada vez, ou escreva "pular". Você também pode pedir alterações, como "adicione meu novo emprego na…".',
  'In the profile, click a job or study to open it and correct any field by hand. + Add starts a new one and × removes one.':
    'No perfil, clique em um emprego ou estudo para abri-lo e corrigir qualquer campo à mão. + Adicionar começa um novo e × remove um.',
  'Press Save profile. Nothing replaces your CV before that, and Undo changes goes back to what was saved.':
    'Pressione Salvar perfil. Nada substitui seu currículo antes disso, e Desfazer alterações volta ao que estava salvo.',
  'To set up a job search from here, tell it what you are looking for ("I am looking for…"). It shows the search under its answer; press Save this job search, then review it in Target jobs.':
    'Para montar uma busca de vagas a partir daqui, diga o que você está procurando ("Estou procurando…"). Ele mostra a busca abaixo da resposta; pressione Salvar esta busca de vagas e depois revise-a em Vagas-alvo.',
  'The app reads PDFs, links and text itself, and what you add is not kept. By default the AI never sees your email, phone or links: the app takes them out and fills those fields itself, and pictures cannot be used. Settings, Privacy changes that. A scanned PDF has no text to read: add its pages as pictures or paste the text. "Upload a JSON file instead", at the bottom of the profile, is still there for a ready-made file.':
    'O app lê os PDFs, os links e o texto por conta própria, e o que você adiciona não é guardado. Por padrão a IA nunca vê seu e-mail, seu telefone nem seus links: o app os tira e preenche esses campos ele mesmo, e não é possível usar imagens. Configurações, Privacidade muda isso. Um PDF escaneado não tem texto para ler: adicione as páginas como imagens ou cole o texto. "Enviar um arquivo JSON em vez disso", no fim do perfil, continua lá para um arquivo já pronto.',
  'Check your models and job boards.': 'Confira seus modelos e sites de vagas.',
  'Both models answer when you press Test, and the boards you want are ticked.':
    'Os dois modelos respondem quando você pressiona Testar, e os sites que você quer estão marcados.',
  'Open Settings': 'Abrir Configurações',
  'Open Settings.': 'Abra Configurações.',
  'Under the models, choose the everyday model (rates jobs, reads forms) and the writing model (CVs, letters, open answers, the Your CV chat). Test checks that one answers.':
    'Nos modelos, escolha o modelo do dia a dia (avalia vagas, lê formulários) e o modelo de redação (currículos, cartas, respostas abertas, o chat de Seu currículo). Testar verifica se um deles responde.',
  'Tick the job boards to search.': 'Marque os sites de vagas onde buscar.',
  'Press Save at the end of that section. Each section of Settings saves by itself.':
    'Pressione Salvar no fim dessa seção. Cada seção de Configurações é salva separadamente.',
  'If searches take too long, lower "Search words per board, per search". If you want older jobs, raise "Only jobs from the last (hours)". With a Claude plan and no API key, press Add a model, then "Claude Code (your Claude plan)". Test also tells you whether a model reads pictures. Privacy decides whether the profile builder may show the AI your contact details. Appearance sets how much glass, light and motion the app shows: choose "Plain" if it feels slow.':
    'Se as buscas demoram demais, diminua "Palavras de busca por site, por busca". Se você quer vagas mais antigas, aumente "Só vagas das últimas (horas)". Com um plano do Claude e sem chave de API, pressione Adicionar um modelo e depois "Claude Code (seu plano do Claude)". Testar também diz se um modelo lê imagens. Privacidade decide se o criador de perfil pode mostrar à IA seus dados de contato. Aparência define quanto vidro, luz e movimento o app mostra: escolha "Simples" se ele parecer lento.',
  'Read your saved form answers once and correct any that are wrong.':
    'Leia uma vez suas respostas de formulários salvas e corrija as que estiverem erradas.',
  'Every answer is true. Claude filled in several from your CV.':
    'Todas as respostas são verdadeiras. O Claude preencheu várias a partir do seu currículo.',
  'Open Form answers': 'Abrir Respostas de formulários',
  'Open Form answers in the side menu.': 'Abra Respostas de formulários no menu lateral.',
  'Under Your details, fill in pay (per month), when you can start, and the countries where you can work without a visa. Each group shows how many of its answers are filled in.':
    'Em Seus dados, preencha o salário (por mês), quando você pode começar e os países onde pode trabalhar sem visto. Cada grupo mostra quantas das suas respostas estão preenchidas.',
  'Open Suggested questions and answer the ones you can. Under Your questions, use Add a question for others, such as DNI.':
    'Abra Perguntas sugeridas e responda às que puder. Em Suas perguntas, use Adicionar uma pergunta para outras, como o DNI.',
  'Press Save answers at the top (or Ctrl+S). "Not saved" beside it means there are changes to save.':
    'Pressione Salvar no topo (ou Ctrl+S). "Não salvo" ao lado significa que há alterações a salvar.',
  'Permit and visa questions are answered from your countries: a country that is not on the list gets "No".':
    'As perguntas sobre permissões e vistos são respondidas conforme seus países: um país que não está na lista recebe "No".',
  'A real search': 'Uma busca real',
  'About half an hour, mostly waiting. A browser window opens by itself; leave it alone.':
    'Cerca de meia hora, quase toda de espera. Uma janela do navegador abre sozinha; não mexa nela.',
  'Press Search for new jobs and wait until it finishes.': 'Pressione Buscar vagas novas e espere até terminar.',
  'Every board shows a result, and new jobs appear in Matches.':
    'Cada site mostra um resultado, e aparecem vagas novas em Vagas compatíveis.',
  'Open Search': 'Abrir Busca',
  'Open Search, and choose one target or leave All active targets.':
    'Abra Busca, e escolha um alvo ou deixe Todos os alvos ativos.',
  'Press Search for new jobs. You can leave the page; the search goes on while the app is running.':
    'Pressione Buscar vagas novas. Você pode sair da página; a busca continua enquanto o app estiver funcionando.',
  'Leave the browser window that opens alone. Some boards are read through it.':
    'Não mexa na janela do navegador que abre. Alguns sites são lidos por meio dela.',
  'When it finishes, look at each board’s result, then open Matches.':
    'Quando terminar, veja o resultado de cada site e depois abra Vagas compatíveis.',
  'The side menu shows how the search is going on every page, and a message tells you when it ends. Under More options, Rate saved jobs scores what you already have without asking the boards (use it after changing a target), and Replace the ratings asks your model to rate your best jobs again (use it after changing your model or your CV).':
    'O menu lateral mostra como vai a busca em todas as páginas, e uma mensagem avisa quando ela termina. Em Mais opções, Avaliar vagas salvas pontua o que você já tem sem consultar os sites (use depois de alterar um alvo), e Substituir as avaliações pede ao seu modelo que avalie de novo suas melhores vagas (use depois de trocar seu modelo ou seu currículo).',
  'Check that no job in Matches needs you in a city you did not choose.':
    'Verifique que nenhuma vaga de Vagas compatíveis precise de você em uma cidade que você não escolheu.',
  'Every job is remote, in one of your cities, or marked as needing a move abroad. If one is not, note its title here.':
    'Cada vaga é remota, fica em uma das suas cidades, ou está marcada como exigindo mudança para o exterior. Se alguma não for, anote o título dela aqui.',
  'Open Matches and look at the place under each title.':
    'Abra Vagas compatíveis e veja o lugar abaixo de cada título.',
  'If it names a city other than yours, open the job and look for "remote" in the description.':
    'Se ele cita uma cidade que não é a sua, abra a vaga e procure "remote" ou "remoto" na descrição.',
  'To add a city where you would go to an office, open Target jobs, press Edit, and add it under "Cities for office jobs".':
    'Para adicionar uma cidade onde você iria a um escritório, abra Vagas-alvo, pressione Editar e adicione-a em "Cidades para vagas presenciais".',
  'Jobs listed in another city of your country stay only if they say they are remote. Office days there, or having to live there, rule them out.':
    'As vagas anunciadas em outra cidade do seu país só ficam se dizem que são remotas. Dias de escritório lá, ou ter que morar lá, as eliminam.',
  'Find jobs marked "Requires moving" or "May require living there" in Matches.':
    'Procure em Vagas compatíveis vagas marcadas "Exige mudança" ou "Pode exigir morar lá".',
  'They are in Europe or Brazil, score 75 or more, and need only Spanish or English. There may be none on some days.':
    'Ficam na Europa ou no Brasil, têm 75 pontos ou mais, e só pedem espanhol ou inglês. Em alguns dias pode não haver nenhuma.',
  'Open Matches and look for the tags. "Requires moving" is an office job abroad. "May require living there" is a remote job for people in that region.':
    'Abra Vagas compatíveis e procure as etiquetas. "Exige mudança" é uma vaga presencial no exterior. "Pode exigir morar lá" é uma vaga remota para pessoas dessa região.',
  'Open the job and read whether the company helps with moving or asks for local experience.':
    'Abra a vaga e leia se a empresa ajuda com a mudança ou pede experiência local.',
  'If you want to keep one, press Interested.': 'Se quiser manter uma, pressione Interessa.',
  'To stop seeing them, open Target jobs, press Edit, and remove Europe or Brazil from the regions.':
    'Para deixar de vê-las, abra Vagas-alvo, pressione Editar e remova Europe ou Brazil das regiões.',
  'Below 75 points they go to Archived by themselves, unless you marked, rated or noted them. Cover letters for office jobs abroad say that you would relocate.':
    'Abaixo de 75 pontos elas vão sozinhas para Arquivada, a não ser que você as tenha marcado, avaliado ou anotado. As cartas de apresentação para vagas presenciais no exterior dizem que você se mudaria.',
  'If you are an EU citizen, have the AI write a cover letter for a job in Europe. If not, skip this.':
    'Se você é cidadão da UE, peça à IA uma carta de apresentação para uma vaga na Europa. Se não, pule este passo.',
  'It says you are an EU citizen and need no visa, and does not say you live in Europe.':
    'Ela diz que você é cidadão da UE e não precisa de visto, e não diz que você mora na Europa.',
  'Check that Form answers has your country under "EU citizenship", such as Italian or Spanish.':
    'Verifique que Respostas de formulários tenha seu país em "Cidadania da UE", por exemplo Italian ou Spanish.',
  'Open a European job in Matches, go down to "Apply", choose Cover letter only, and press Write with API.':
    'Abra uma vaga europeia em Vagas compatíveis, desça até "Candidatar-se", escolha Só a carta de apresentação e pressione Escrever com a API.',
  'CVs get it too, under your name. Applications outside Europe never mention it.':
    'Os currículos também trazem isso, abaixo do seu nome. As candidaturas fora da Europa nunca o mencionam.',
  'Once you have rated 10 jobs you like and 10 you do not, let the app learn from them.':
    'Quando você tiver avaliado 10 vagas de que gosta e 10 de que não gosta, deixe o app aprender com elas.',
  'The jobs you would take move up. Skip this until you have enough ratings.':
    'As vagas que você aceitaria sobem. Pule isto até ter avaliações suficientes.',
  'Open Stats': 'Abrir Estatísticas',
  'Mark at least 10 jobs as Good match (or Interested, or Applied) and 10 as Poor match (or Skipped).':
    'Marque pelo menos 10 vagas como Boa compatibilidade (ou Interessa, ou Enviada) e 10 como Baixa compatibilidade (ou Descartada).',
  'Open Stats, go to Learning, and press Learn from my ratings.':
    'Abra Estatísticas, vá a Aprendizado e pressione Aprender com minhas avaliações.',
  'Look at Matches: the order follows what you liked.': 'Veja Vagas compatíveis: a ordem segue o que você gostou.',
  'Back to the default weights undoes it. The Boards and Search words views show what brings jobs you like; under Search words, choose "Candidates to drop" to see the words that are not worth a search.':
    'Voltar aos pesos padrão desfaz isso. As visões Sites e Palavras de busca mostram o que traz vagas de que você gosta; em Palavras de busca, escolha "Candidatas a remover" para ver as palavras que não valem uma busca.',
  Telegram: 'Telegram',
  'On your phone, with the app running on the computer.': 'No seu celular, com o app funcionando no computador.',
  'Send yourself a digest, the Telegram message with your best new jobs. Run this in the backend folder.':
    'Envie a si mesmo um resumo, a mensagem do Telegram com suas melhores vagas novas. Execute isto na pasta backend.',
  'A title with the date, up to 5 jobs, and a last message with how many more are waiting.':
    'Um título com a data, até 5 vagas, e uma última mensagem com quantas mais esperam.',
  'The daily search sends this by itself. To get one now, open a terminal in the backend folder and run the command.':
    'A busca diária o envia sozinha. Para receber um agora, abra um terminal na pasta backend e execute o comando.',
  'Read the jobs on your phone: each one is its own message with its score and how to apply.':
    'Leia as vagas no seu celular: cada uma é uma mensagem separada com sua pontuação e como se candidatar.',
  'Use the buttons below each job: Prepare application, Skip, or Open posting.':
    'Use os botões abaixo de cada vaga: Prepare application, Skip ou Open posting.',
  'A job is sent only once. In Settings, "Most jobs per digest" and "Lowest score to include" change what arrives.':
    'Uma vaga é enviada uma única vez. Em Configurações, "Máximo de vagas por resumo" e "Pontuação mínima para incluir" mudam o que chega.',
  'Press Skip on one job, then "Skipped. Undo".': 'Pressione Skip em uma vaga, depois "Skipped. Undo".',
  'The buttons change each time, and the job ends up not skipped.':
    'Os botões mudam a cada vez, e a vaga acaba não descartada.',
  'Press Skip below a job you do not want.': 'Pressione Skip abaixo de uma vaga que você não queira.',
  'Changed your mind? Press "Skipped. Undo" on the same message.':
    'Mudou de ideia? Pressione "Skipped. Undo" na mesma mensagem.',
  'It is the same as Skipped in Matches, and counts as a "no" when the app learns from you.':
    'É o mesmo que Descartada em Vagas compatíveis, e conta como um "não" quando o app aprende com você.',
  'Press Prepare application on two jobs, one right after the other.':
    'Pressione Prepare application em duas vagas, uma logo depois da outra.',
  'A pinned message shows what is being written and what waits. It disappears when both are done.':
    'Uma mensagem fixada mostra o que está sendo escrito e o que espera. Ela some quando as duas ficam prontas.',
  'Press Prepare application below a job.': 'Pressione Prepare application abaixo de uma vaga.',
  'Press it on more jobs if you like. They are written one at a time.':
    'Pressione em mais vagas se quiser. Elas são escritas uma de cada vez.',
  'Follow the pinned message at the top of the chat.': 'Acompanhe a mensagem fixada no topo do chat.',
  'The app must be running on the computer. If you close it halfway, it goes on when you start it again.':
    'O app precisa estar funcionando no computador. Se você o fechar no meio, ele continua quando você o iniciar de novo.',
  'Open the CV and the cover letter PDFs that arrive.':
    'Abra os PDFs do currículo e da carta de apresentação que chegam.',
  'They look professional and fit the job.': 'Parecem profissionais e combinam com a vaga.',
  'Wait for the two PDFs in the chat.': 'Espere os dois PDFs no chat.',
  'Open each one and read it.': 'Abra cada um e leia.',
  'Then use Approve, Redo or Change… below them.': 'Depois use Approve, Redo ou Change… abaixo deles.',
  'They are also saved with the job in Matches, and the extension can attach them to a form.':
    'Eles também ficam salvos com a vaga em Vagas compatíveis, e a extensão pode anexá-los a um formulário.',
  'Press Change…, pick another language, and wait for the new version.':
    'Pressione Change…, escolha outro idioma e espere a nova versão.',
  'New PDFs arrive in that language.': 'Chegam PDFs novos nesse idioma.',
  'Press Change… below the PDFs.': 'Pressione Change… abaixo dos PDFs.',
  'Pick In Spanish, In English, or one of your targets to stress that kind of experience.':
    'Escolha In Spanish, In English, ou um dos seus alvos para destacar esse tipo de experiência.',
  'Wait for the new PDFs. ‹ Back leaves everything as it was.': 'Espere os PDFs novos. ‹ Back deixa tudo como estava.',
  'Redo writes them again with the same language and focus.': 'Redo os escreve de novo com o mesmo idioma e foco.',
  'Press Approve.': 'Pressione Approve.',
  'It shows where to apply. Nothing is sent to the company. Press "I sent it" only if you really applied.':
    'Mostra onde se candidatar. Nada é enviado à empresa. Pressione "I sent it" só se você realmente se candidatou.',
  'Press Approve when you like both PDFs.': 'Pressione Approve quando gostar dos dois PDFs.',
  'Press "Open where to apply" and apply there yourself.':
    'Pressione "Open where to apply" e candidate-se lá você mesmo.',
  'Come back and press "I sent it".': 'Volte e pressione "I sent it".',
  '"I sent it" marks the job as applied and remembers which CV and letter you used.':
    '"I sent it" marca a vaga como candidatura enviada e lembra qual currículo e qual carta você usou.',
  'Extension: practice forms': 'Extensão: formulários de prática',
  'In Firefox. Open about:debugging#/runtime/this-firefox, press "Load Temporary Add-on…" and pick extension/manifest.json. Firefox forgets it when it closes.':
    'No Firefox. Abra about:debugging#/runtime/this-firefox, pressione "Load Temporary Add-on…" e escolha extension/manifest.json. O Firefox a esquece quando é fechado.',
  'Press the extension button.': 'Pressione o botão da extensão.',
  'It says "Connected to the app." Reload it first if you loaded it before today.':
    'Diz "Connected to the app." Recarregue-a antes se você a carregou antes de hoje.',
  'Open about:debugging#/runtime/this-firefox in Firefox.': 'Abra about:debugging#/runtime/this-firefox no Firefox.',
  'First time: press "Load Temporary Add-on…" and pick extension/manifest.json. After an update: press Reload on Job matches.':
    'Na primeira vez: pressione "Load Temporary Add-on…" e escolha extension/manifest.json. Depois de uma atualização: pressione Reload em Job matches.',
  'Press the puzzle icon in the toolbar, then Job matches.':
    'Pressione o ícone de quebra-cabeça na barra de ferramentas, depois Job matches.',
  'If it says the app is not running, start the app. Once the extension is signed, it stays installed and you skip this.':
    'Se disser que o app não está funcionando, inicie o app. Quando a extensão estiver assinada, ela fica instalada e você pula isto.',
  'On the Spanish practice form, press Alt+Shift+F.': 'No formulário de prática em espanhol, pressione Alt+Shift+F.',
  'Your DNI is filled and orange. Pay is a monthly amount in pesos.':
    'Seu DNI está preenchido e em laranja. O salário é um valor mensal em pesos.',
  'Open the Spanish form': 'Abrir o formulário em espanhol',
  'Open the form.': 'Abra o formulário.',
  'Press Alt+Shift+F, or press the extension button and Fill in this form.':
    'Pressione Alt+Shift+F, ou pressione o botão da extensão e Fill in this form.',
  'Read the panel at the bottom right.': 'Leia o painel no canto inferior direito.',
  'Green is from your details. Orange needs a check. Red is left for you. Press a name in the panel to jump to that field.':
    'Verde vem dos seus dados. Laranja precisa de uma conferida. Vermelho fica para você. Pressione um nome no painel para pular para esse campo.',
  'On the English practice form, pick a job in the extension and press Fill in this form.':
    'No formulário de prática em inglês, escolha uma vaga na extensão e pressione Fill in this form.',
  'Green and orange fields are right, and red ones say why they were left to you.':
    'Os campos verdes e laranja estão certos, e os vermelhos dizem por que ficaram para você.',
  'Open the English form': 'Abrir o formulário em inglês',
  'Under "For this job", choose a job. The list has jobs marked Interested, and jobs with a CV or letter already written.':
    'Em "For this job", escolha uma vaga. A lista tem as vagas marcadas Interessa, e as que já têm um currículo ou uma carta escritos.',
  'Press Fill in this form.': 'Pressione Fill in this form.',
  'Choosing the job is what lets it use that job’s cover letter, write drafts and attach your CV.':
    'Escolher a vaga é o que permite usar a carta de apresentação dessa vaga, escrever rascunhos e anexar seu currículo.',
  'Have the AI answer the open questions on the English form.':
    'Peça à IA que responda às perguntas abertas do formulário em inglês.',
  'Questions such as "Why do you want to work here?" get short answers that are true and sound like you.':
    'Perguntas como "Why do you want to work here?" recebem respostas curtas que são verdadeiras e soam como você.',
  'Fill in the form with a job chosen.': 'Preencha o formulário com uma vaga escolhida.',
  'Press Write drafts in the panel. It can take a minute.': 'Pressione Write drafts no painel. Pode levar um minuto.',
  'Read and edit each answer in the form.': 'Leia e edite cada resposta no formulário.',
  'Some companies forbid AI answers. If the page says so, the panel warns you first.':
    'Algumas empresas proíbem respostas feitas com IA. Se a página disser isso, o painel avisa você antes.',
  'Fill in the tricky form, without choosing a job.': 'Preencha o formulário difícil, sem escolher uma vaga.',
  '"Needs you" lists only Username and LinkedIn. City is picked from its list, guesses have a dashed outline and a ⚠, and nothing is submitted.':
    '"Needs you" lista só Username e LinkedIn. City é escolhida da lista dela, os palpites têm uma borda tracejada e um ⚠, e nada é enviado.',
  'Open the tricky form': 'Abrir o formulário difícil',
  'Open the form and press Alt+Shift+F.': 'Abra o formulário e pressione Alt+Shift+F.',
  'Look at "⚠ Not sure about these": the app guessed, and says what it thinks each field asks for.':
    'Veja "⚠ Not sure about these": o app deu um palpite, e diz o que acha que cada campo pede.',
  'Use Copy next to a value that the page refused, and paste it yourself.':
    'Use Copy ao lado de um valor que a página recusou, e cole você mesmo.',
  'If you correct a guess and the panel shows "Save this answer", press it: next time that question gets your answer.':
    'Se você corrigir um palpite e o painel mostrar "Save this answer", pressione: na próxima vez essa pergunta recebe sua resposta.',
  'Change one field by hand, then press Fill again.': 'Altere um campo à mão, depois pressione Fill again.',
  'What you wrote stays.': 'O que você escreveu fica.',
  'Type something different in a filled field.': 'Digite algo diferente em um campo preenchido.',
  'Press Fill again in the panel.': 'Pressione Fill again no painel.',
  'Use Fill again whenever a page shows new fields after you answer something.':
    'Use Fill again sempre que uma página mostrar campos novos depois que você responde algo.',
  'Click into the box under "Level", press "Answer one field…" in the panel, and give it the question "What is your English level?".':
    'Clique dentro da caixa abaixo de "Level", pressione "Answer one field…" no painel e dê a pergunta "What is your English level?".',
  'The box gets your English level. With an empty question it asks you for one, and it never fills in Password.':
    'A caixa recebe seu nível de inglês. Com uma pergunta vazia ele pede uma, e nunca preenche Password.',
  'Fill in the form first, so the panel is open.': 'Primeiro preencha o formulário, para que o painel esteja aberto.',
  'Click into the answer box on the page, the one the extension got wrong or left empty.':
    'Clique dentro da caixa de resposta na página, a que a extensão preencheu errado ou deixou vazia.',
  'Press "Answer one field…" at the bottom of the panel.': 'Pressione "Answer one field…" na parte de baixo do painel.',
  'Paste or type the question as you read it, for example "What is your English level?", and press Answer it.':
    'Cole ou digite a pergunta como você a lê, por exemplo "What is your English level?", e pressione Answer it.',
  'It answers from your details and saved answers first. If they do not cover the question, the AI writes an answer from your CV; that needs a job chosen in the extension. What was in the field is replaced. While the box is open, clicking into another field moves it to that field and keeps what you typed. Passwords and personal questions are still left to you.':
    'Primeiro ele responde com seus dados e suas respostas salvas. Se eles não cobrem a pergunta, a IA escreve uma resposta a partir do seu currículo; isso precisa de uma vaga escolhida na extensão. O que estava no campo é substituído. Enquanto a caixa está aberta, clicar em outro campo a leva para esse campo e mantém o que você digitou. Senhas e perguntas pessoais continuam ficando para você.',
  'Fill in the form about past jobs, then correct its dates and rewrite its text.':
    'Preencha o formulário sobre empregos anteriores, depois corrija as datas e reescreva o texto.',
  'Company, dates and lists fill in from your CV. The text that was already there changes only when you press Rewrite.':
    'A empresa, as datas e as listas são preenchidas a partir do seu currículo. O texto que já estava lá só muda quando você pressiona Rewrite.',
  'Open the past jobs form': 'Abrir o formulário de empregos anteriores',
  'Open the form, choose a job in the extension and press Alt+Shift+F. Wait until the panel says how many fields it filled in.':
    'Abra o formulário, escolha uma vaga na extensão e pressione Alt+Shift+F. Espere até o painel dizer quantos campos preencheu.',
  '"Different from your CV" lists dates on the page that do not match your CV. Press Use my CV’s dates to correct them.':
    '"Different from your CV" lista datas da página que não batem com seu currículo. Pressione Use my CV’s dates para corrigi-las.',
  '"Already written here" lists texts that were there before, often from the site’s own CV import. Press Rewrite for new ones, in the language of the form and within its limit.':
    '"Already written here" lista textos que já estavam lá, muitas vezes da importação de currículo do próprio site. Pressione Rewrite para ter novos, no idioma do formulário e dentro do limite dele.',
  'To steer one answer, press "Change it…" under it, say what you want ("talk about my other project instead", "shorter", "more about SQL") and press Write it again.':
    'Para orientar uma resposta, pressione "Change it…" abaixo dela, diga o que você quer ("fale do meu outro projeto", "mais curto", "mais sobre SQL") e pressione Write it again.',
  'Press Write drafts for the descriptions that are still empty.':
    'Pressione Write drafts para as descrições que continuam vazias.',
  'If a site offers to import your CV, you can skip that and fill in the form by hand: imports often get dates wrong and shorten your text.':
    'Se um site oferece importar seu currículo, você pode pular isso e preencher o formulário à mão: as importações costumam errar as datas e encurtar seu texto.',
  'Extension: real sites': 'Extensão: sites reais',
  'In Firefox, with your own accounts.': 'No Firefox, com suas próprias contas.',
  'Open a search from the Launch pad and scroll through the results.':
    'Abra uma busca em Acessos rápidos e role pelos resultados.',
  'Jobs get a badge such as "New" or "Saved" with a score, and the new ones appear in Matches.':
    'As vagas recebem um selo como "New" ou "Saved" com uma pontuação, e as novas aparecem em Vagas compatíveis.',
  'Open Launch pad': 'Abrir Acessos rápidos',
  'Open the Launch pad and press a search, or press Alt+Shift+N for the next one.':
    'Abra Acessos rápidos e pressione uma busca, ou pressione Alt+Shift+N para a próxima.',
  'Scroll through the results as you normally would.': 'Role pelos resultados como você faria normalmente.',
  'Click a job to open it, so its full description is saved too.':
    'Clique em uma vaga para abri-la, assim a descrição completa também é salva.',
  'Badges: "New" was just saved, "Saved" was already in the app, "Not a match" was dropped by your targets. The number is the score.':
    'Selos: "New" acabou de ser salva, "Saved" já estava no app, "Not a match" foi descartada pelos seus alvos. O número é a pontuação.',
  'On a results page, press Alt+Shift+A and keep your hands off.':
    'Em uma página de resultados, pressione Alt+Shift+A e não toque em nada.',
  'It opens each new job, then goes to the next page. Any key or click pauses it.':
    'Ele abre cada vaga nova, depois vai para a página seguinte. Qualquer tecla ou clique o pausa.',
  'Open a page of results on LinkedIn or Indeed.': 'Abra uma página de resultados no LinkedIn ou no Indeed.',
  'Press Alt+Shift+A. A banner shows which job it is reading.':
    'Pressione Alt+Shift+A. Uma faixa mostra qual vaga ele está lendo.',
  'Press any key or click to pause. Press Alt+Shift+A to go on.':
    'Pressione qualquer tecla ou clique para pausar. Pressione Alt+Shift+A para continuar.',
  'Alt+Shift+P goes to the next page. Tick "When a search ends, open the next one" in the extension to go through the whole list.':
    'Alt+Shift+P vai para a página seguinte. Marque "When a search ends, open the next one" na extensão para percorrer a lista toda.',
  'One real application': 'Uma candidatura real',
  'In Firefox, with a job you really want. Nothing is sent until you press the company’s own button.':
    'No Firefox, com uma vaga que você queira de verdade. Nada é enviado até você pressionar o botão da própria empresa.',
  'Choose a job that says "On the company’s site" and mark it Interested.':
    'Escolha uma vaga que diga "No site da empresa" e marque-a Interessa.',
  'It stays marked. This is what puts the job in the extension’s list.':
    'Ela fica marcada. É isto que põe a vaga na lista da extensão.',
  'Open Matches and press jobs until "Apply" says "On the company’s site".':
    'Abra Vagas compatíveis e pressione vagas até "Candidatar-se" dizer "No site da empresa".',
  'Press Interested.': 'Pressione Interessa.',
  'Jobs that apply inside LinkedIn (Easy Apply) use LinkedIn’s own window, not a company form.':
    'As vagas em que você se candidata dentro do LinkedIn (Easy Apply) usam a janela do próprio LinkedIn, não um formulário da empresa.',
  'Have the AI write your CV and cover letter for that job, and read both.':
    'Peça à IA que escreva seu currículo e sua carta de apresentação para essa vaga, e leia os dois.',
  'Everything in them is true, and they are in the language of the posting.':
    'Tudo o que dizem é verdade, e estão no idioma do anúncio.',
  'In the same job, go down to "Apply", choose "Resume and cover letter" and press Write with API.':
    'Na mesma vaga, desça até "Candidatar-se", escolha "Currículo e carta de apresentação" e pressione Escrever com a API.',
  'Read both drafts. If something is off, write them again or correct it in the form later.':
    'Leia os dois rascunhos. Se algo não estiver bom, escreva-os de novo ou corrija depois no formulário.',
  'From the phone: Prepare application in Telegram does the same.':
    'Pelo celular: Prepare application no Telegram faz o mesmo.',
  'Open the posting and press its Apply button to reach the company’s form.':
    'Abra o anúncio e pressione o botão Apply dele para chegar ao formulário da empresa.',
  'The form opens in its own tab. Sign in or create an account yourself if it asks.':
    'O formulário abre em sua própria aba. Entre ou crie uma conta você mesmo se ele pedir.',
  'Press "Open the posting" or "Open the form".': 'Pressione "Abrir o anúncio" ou "Abrir o formulário".',
  'On LinkedIn, press Apply. The company’s site opens.': 'No LinkedIn, pressione Apply. O site da empresa abre.',
  'If the form sits inside another site’s page, the extension offers "Open the form in its own tab".':
    'Se o formulário fica dentro da página de outro site, a extensão oferece "Open the form in its own tab".',
  'Press the extension button, choose the job, and press Fill in this form.':
    'Pressione o botão da extensão, escolha a vaga e pressione Fill in this form.',
  'Most fields fill in. "Needs you" has only things the app could not know.':
    'A maioria dos campos é preenchida. "Needs you" tem só coisas que o app não tinha como saber.',
  'Press the extension button and check that the right job is chosen.':
    'Pressione o botão da extensão e verifique que a vaga certa está escolhida.',
  'Press Fill in this form. The first time, it takes a few seconds while the model reads unclear fields.':
    'Pressione Fill in this form. Na primeira vez leva alguns segundos enquanto o modelo lê os campos pouco claros.',
  'It never presses the form’s own buttons and never ticks boxes such as terms and conditions.':
    'Ele nunca pressiona os botões do próprio formulário e nunca marca caixas como a de termos e condições.',
  'Check every orange and ⚠ field, above all pay, visas, and dropdowns.':
    'Confira cada campo laranja e com ⚠, principalmente salário, vistos e listas suspensas.',
  'The answers are right. Note here any that are wrong, with the exact question.':
    'As respostas estão certas. Anote aqui as que estiverem erradas, com a pergunta exata.',
  'Go through "⚠ Not sure about these" and "Check these" in the panel, pressing each name to jump to it.':
    'Percorra "⚠ Not sure about these" e "Check these" no painel, pressionando cada nome para pular até ele.',
  'Correct what is wrong directly in the form.': 'Corrija o que estiver errado direto no formulário.',
  'Answer what is under "Needs you", and press "Save this answer" on the ones that will come up again.':
    'Responda ao que está em "Needs you", e pressione "Save this answer" nas que vão aparecer de novo.',
  'If a field was read wrongly or not at all, click into it, press "Answer one field…" in the panel and paste its question.':
    'Se um campo foi lido errado ou não foi lido, clique dentro dele, pressione "Answer one field…" no painel e cole a pergunta dele.',
  'Pay counts as monthly, and in your own currency, gross, when a form from your country names none.':
    'O salário conta como mensal, e bruto na sua moeda quando um formulário do seu país não cita nenhuma.',
  'If the form asks open questions, such as "Why do you want to work here?", have the AI answer them.':
    'Se o formulário faz perguntas abertas, como "Por que você quer trabalhar aqui?", peça à IA que as responda.',
  'The answers are true and sound like you.': 'As respostas são verdadeiras e soam como você.',
  'Press Write drafts in the panel.': 'Pressione Write drafts no painel.',
  'Read each answer and make it yours.': 'Leia cada resposta e deixe-a com a sua cara.',
  'They use only your CV, your cover letter and the posting. If your CV does not answer a question, it is left to you.':
    'Elas usam só seu currículo, sua carta de apresentação e o anúncio. Se seu currículo não responde a uma pergunta, ela fica para você.',
  'Press Attach CV, and Attach cover letter if it is offered.':
    'Pressione Attach CV, e Attach cover letter se for oferecido.',
  'The form shows the files. If it fills fields from your CV, check that they are still right.':
    'O formulário mostra os arquivos. Se ele preencher campos a partir do seu currículo, verifique que continuam certos.',
  'Press Attach CV in the panel.': 'Pressione Attach CV no painel.',
  'Press Attach cover letter if it is there.': 'Pressione Attach cover letter se estiver lá.',
  'Check that the form shows both file names.': 'Verifique que o formulário mostra os nomes dos dois arquivos.',
  'The buttons appear only when the form has a place for the file and you chose a job.':
    'Os botões só aparecem quando o formulário tem um lugar para o arquivo e você escolheu uma vaga.',
  'If the form has more pages, go to the next one and press Alt+Shift+F.':
    'Se o formulário tem mais páginas, vá para a seguinte e pressione Alt+Shift+F.',
  'It fills each page in turn.': 'Ele preenche cada página, uma após a outra.',
  'Press the form’s own Next button.': 'Pressione o botão de avançar do próprio formulário.',
  'When the new page shows, press Alt+Shift+F.': 'Quando a página nova aparecer, pressione Alt+Shift+F.',
  'Going back is safe: fields that have something in them are never changed.':
    'Voltar é seguro: os campos que já têm algo nunca são alterados.',
  'Read it all once more and send it yourself. Then press I sent it in the extension.':
    'Leia tudo mais uma vez e envie você mesmo. Depois pressione I sent it na extensão.',
  'The job appears in the Applied list of Matches, marked "Applied today".':
    'A vaga aparece na lista Enviada de Vagas compatíveis, marcada "Candidatura enviada hoje".',
  'Open the Applied list': 'Abrir a lista Enviada',
  'Read the whole form.': 'Leia o formulário inteiro.',
  'Press the company’s own Send or Apply button.':
    'Pressione o botão de enviar ou de se candidatar da própria empresa.',
  'Press the extension button, then I sent it.': 'Pressione o botão da extensão, depois I sent it.',
  'If you sent it somewhere else, mark the job Applied in Matches instead.':
    'Se você enviou por outro lugar, marque a vaga como Enviada em Vagas compatíveis.',
  'Change the stage of an application, then change it back.':
    'Altere a etapa de uma candidatura, depois volte a deixá-la como estava.',
  'The new stage shows beside the job in the list, and is still there after you reload the page.':
    'A nova etapa aparece ao lado da vaga na lista, e continua lá depois de recarregar a página.',
  'In Matches, open the Applied list. Each job shows how long you have been waiting, or the stage it reached.':
    'Em Vagas compatíveis, abra a lista Enviada. Cada vaga mostra há quanto tempo você espera, ou a etapa a que chegou.',
  'When a company answers, open the job, go down to step 4 of "Apply" and change the stage: They replied, Interview, Offer or Rejected.':
    'Quando uma empresa responder, abra a vaga, desça até o passo 4 de "Candidatar-se" e altere a etapa: Responderam, Entrevista, Proposta ou Recusada.',
  'Step 4 also lets you correct the date and which CV and letter you sent.':
    'O passo 4 também deixa você corrigir a data e qual currículo e qual carta você enviou.',
  'Linux Mint': 'Linux Mint',
  'On your main computer.': 'No seu computador principal.',
  'Run the setup, choosing when the daily search should start.':
    'Execute a instalação, escolhendo a que horas a busca diária deve começar.',
  'It finishes without errors.': 'Termina sem erros.',
  'Install Node 24 or newer, and copy or clone the project.':
    'Instale o Node 24 ou mais novo, e copie ou clone o projeto.',
  'Open a terminal in the project folder and run the command, with the time you want.':
    'Abra um terminal na pasta do projeto e execute o comando, com a hora que você quiser.',
  'To stop the daily search later, run ./setup.sh --remove-daily.':
    'Para parar a busca diária mais tarde, execute ./setup.sh --remove-daily.',
  'It is safe to run again: it never deletes your data.': 'É seguro executá-la de novo: ela nunca apaga seus dados.',
  'Start the app with "Job matches" in the menu.': 'Inicie o app com "Job matches" no menu.',
  'A window with a log opens, App and Pages say Running, and Open the app works. A new computer starts empty until you set it up.':
    'Abre uma janela com um registro, App e Pages dizem Running, e Open the app funciona. Um computador novo começa vazio até você configurá-lo.',
  'Open the Mint menu, type "Job matches" and press Enter. The setup adds it there.':
    'Abra o menu do Mint, digite "Job matches" e pressione Enter. A instalação o adiciona lá.',
  'Wait for the green dots and press Open the app.': 'Espere os pontos verdes e pressione Open the app.',
  'Press Quit to stop the app. Closing the window only hides it as an icon beside the clock; on a desktop with no place for such icons, closing the window stops the app.':
    'Pressione Quit para parar o app. Fechar a janela só a esconde como um ícone ao lado do relógio; em uma área de trabalho sem lugar para esses ícones, fechar a janela para o app.',
  'Prefer the terminal? Run ./start.sh and open http://localhost:5173. To keep your jobs and answers, close the app on both computers and copy backend/data/jobs.db over before the first start.':
    'Prefere o terminal? Execute ./start.sh e abra http://localhost:5173. Para manter suas vagas e respostas, feche o app nos dois computadores e copie backend/data/jobs.db para o novo antes da primeira inicialização.',
  'Wait for the next daily search. Run the app on one computer only.':
    'Espere a próxima busca diária. Use o app em um só computador.',
  'The digest arrives in Telegram without you doing anything.': 'O resumo chega ao Telegram sem você fazer nada.',
  'Leave the computer on at the time you chose.': 'Deixe o computador ligado na hora que você escolheu.',
  'Keep the app running too: the Telegram buttons work only while it is.':
    'Deixe também o app funcionando: os botões do Telegram só funcionam enquanto ele estiver.',
  'Two copies of the app cannot listen to the same Telegram bot, so close the one on the other computer.':
    'Duas cópias do app não podem escutar o mesmo bot do Telegram, então feche a do outro computador.',
  'Target job': 'Vaga-alvo',
  'A kind of job you want, such as IT support, with its titles, search words and places.':
    'Um tipo de vaga que você quer, como suporte de TI, com seus títulos, palavras de busca e lugares.',
  Match: 'Vaga compatível',
  'A job the app found that fits one of your target jobs. Its score goes from 0 to 100.':
    'Uma vaga que o app encontrou e que combina com uma das suas vagas-alvo. Sua pontuação vai de 0 a 100.',
  'Documents, or drafts': 'Documentos, ou rascunhos',
  'A CV (the app calls it Resume) and a cover letter the AI writes for one job, from your own CV. They are saved with that job, and nobody receives them until you send them.':
    'Um currículo e uma carta de apresentação que a IA escreve para uma vaga, a partir do seu próprio currículo. Ficam salvos com essa vaga, e ninguém os recebe até você enviá-los.',
  'The button that makes the AI write those documents. It is in Matches, under "Apply", once you open a job.':
    'O botão que faz a IA escrever esses documentos. Fica em Vagas compatíveis, em "Candidatar-se", quando você abre uma vaga.',
  'Everyday model and writing model': 'Modelo do dia a dia e modelo de redação',
  'the two AIs. The everyday one rates jobs; the writing one writes to companies.':
    'as duas IAs. O do dia a dia avalia vagas; o de redação escreve para as empresas.',
  Digest: 'Resumo',
  'The daily Telegram message with your best new jobs.': 'A mensagem diária do Telegram com suas melhores vagas novas.',
  'Ready-made LinkedIn and Indeed searches for when you browse yourself.':
    'Buscas do LinkedIn e do Indeed já prontas para quando você navega por conta própria.',
  Panel: 'Painel',
  'The box the extension shows at the bottom right of a form, saying what it filled and what is left.':
    'A caixa que a extensão mostra no canto inferior direito de um formulário, com o que preencheu e o que falta.',
  'Open question': 'Pergunta aberta',
  'One that needs sentences, such as "Why do you want to work here?" Write drafts answers these.':
    'Uma que pede frases, como "Por que você quer trabalhar aqui?" Write drafts responde a elas.',
  Works: 'Funciona',
  Problem: 'Problema',
  Skip: 'Pular',
  '{done} of {total} done, {n} problems': [
    '{done} de {total} feitos, {n} problema',
    '{done} de {total} feitos, {n} problemas',
  ],
  'How to use it': 'Como usar',
  'Good to know: ': 'Bom saber: ',
  'What did you see?': 'O que você viu?',
  'What went wrong: {step}': 'O que deu errado: {step}',
  'It works if: ': 'Funciona se: ',
  'Everything is checked': 'Tudo foi verificado',
  'Copy the report to share problems.': 'Copie o relatório para compartilhar os problemas.',
  'Could not copy': 'Não foi possível copiar',
  'Copy report': 'Copiar relatório',
  'Clear all marks and notes?': 'Limpar todas as marcas e notas?',
  'Manual and test checklist': 'Manual e lista de testes',
  'Steps done': 'Passos feitos',
  'Every function of the app, with how to use it and how to tell that it works. Mark each one as you try it. If something breaks, write what you saw, then press Copy report and paste it to Claude. Your marks are saved in this browser.':
    'Todas as funções do app, com como usá-las e como saber que funcionam. Marque cada uma conforme for testando. Se algo falhar, escreva o que você viu, depois pressione Copiar relatório e cole no Claude. Suas marcas ficam salvas neste navegador.',
  'Words used here': 'Palavras usadas aqui',
  'Open all instructions': 'Abrir todas as instruções',
  'Show only what is left': 'Mostrar só o que falta',
  'Clear all marks': 'Limpar todas as marcas',

  // Messages from the backend, by code
  'Something went wrong in the app. Try again.': 'Algo deu errado no app. Tente de novo.',
  'Add your CV first.': 'Adicione seu currículo primeiro.',
  'Add a target job first, and keep at least one switched on.':
    'Adicione uma vaga-alvo primeiro, e deixe pelo menos uma ativada.',
  'A search is running. Wait for it to finish.': 'Há uma busca em andamento. Espere ela terminar.',
  'No AI model is set for this. Add one in Settings first.':
    'Não há um modelo de IA para isso. Adicione um em Configurações.',
  'The answer from the AI could not be used. Try again.': 'Não foi possível usar a resposta da IA. Tente de novo.',
  'That answer is not a usable target draft. Copy the whole answer, from the first brace to the last.':
    'Essa resposta não serve como rascunho de alvo. Copie a resposta inteira, da primeira chave até a última.',
  'That is not a web address. Copy the link from the address bar of the job page.':
    'Isso não é um endereço da web. Copie o link da barra de endereços da página da vaga.',
  'No message found. Open your bot in Telegram, send it any message, and try again.':
    'Nenhuma mensagem encontrada. Abra seu bot no Telegram, envie qualquer mensagem e tente de novo.',
  'Mark the job as applied first.': 'Primeiro marque a vaga como candidatura enviada.',
  'Pictures cannot be checked for contact details, so they are not sent while contact details are kept from the model. Paste the text instead.':
    'Não dá para verificar se uma imagem tem dados de contato, então elas não são enviadas enquanto seus dados de contato ficam ocultos do modelo. Cole o texto.',
  'That target job no longer exists.': 'Essa vaga-alvo não existe mais.',
  'That job no longer exists.': 'Essa vaga não existe mais.',
  'That model is no longer saved.': 'Esse modelo não está mais salvo.',
  'This chat stays in the language it started in, so nothing is lost. A reload starts a new one.':
    'Este chat continua no idioma em que começou, assim nada se perde. Ao recarregar a página começa um novo.',
  'Connecting…': 'Conectando…',
  'Asking Claude for a first answer. This can take half a minute.':
    'Pedindo ao Claude uma primeira resposta. Pode levar meio minuto.',
  'It reads your CV, rates how well each job fits you and writes your applications. Paste an API key from an AI provider; some are free.':
    'Lê seu CV, avalia o quanto cada vaga combina com você e escreve suas candidaturas. Cole uma chave de API de um provedor de IA; algumas são gratuitas.',
  'Looking for Claude Code…': 'Procurando o Claude Code…',
  '{check} Claude Code is at {path}': '{check} O Claude Code está em {path}',
  'Still not found. Paste its location above.': 'Ainda não apareceu. Cole o local acima.',
  'Claude Code is not at that location.': 'O Claude Code não está nesse local.',
  Check: 'Verificar',
  'Claude Code was not found on this computer. {install}, open it once to sign in with your Claude account, then press Check.':
    'O Claude Code não foi encontrado neste computador. {install}, abra-o uma vez para entrar com sua conta do Claude e pressione Verificar.',
  'Install it': 'Instale-o',
  'Location of Claude Code': 'Local do Claude Code',
  'Already installed? Paste its location': 'Já está instalado? Cole o local',
  'To find it, type {command} in a terminal.': 'Para encontrar, digite {command} em um terminal.',
  'Another one': 'Outro',
  Connect: 'Conectar',
  'Leave empty for a local server.': 'Deixe vazia para um servidor local.',
  'Get a key from {name}': 'Obter uma chave da {name}',
  'It is stored on this computer only.': 'Ela fica guardada só neste computador.',
  'As the provider writes it.': 'Como o provedor escreve.',
  'See the names': 'Ver os nomes',
  Provider: 'Provedor',
  "Don't have an API key? {claude}.": 'Não tem uma chave de API? {claude}.',
  'Use your Claude subscription with the Claude bridge': 'Use sua assinatura do Claude com a ponte do Claude',
  'Claude Code was not found when it was needed. Check its location above.':
    'O Claude Code não foi encontrado quando foi preciso. Confira o local acima.',
  'Claude Code is not signed in. Open it once, sign in with your Claude account, then try again.':
    'O Claude Code não está conectado a uma conta. Abra-o uma vez, entre com sua conta do Claude e tente de novo.',
  'The Claude bridge did not start. Open the app from its own window (Job matches), which starts it, then try again.':
    'A ponte do Claude não começou. Abra o app pela janela dele (Job matches), que a inicia, e tente de novo.',
  'The Claude bridge lets the app use your Claude subscription through {program}, a free program from Anthropic. What the app asks counts toward your plan’s limits.':
    'A ponte do Claude permite que o app use sua assinatura do Claude pelo {program}, um programa gratuito da Anthropic. O que o app pede conta para os limites do seu plano.',
  'Use an API key instead': 'Usar uma chave de API',
  'Nothing answered at that address. Check it, and your internet connection.':
    'Nada respondeu nesse endereço. Confira o endereço e sua conexão com a internet.',
  // Interview practice
  'Answer##verb': 'Responder',
  'That practice no longer exists.': 'Essa prática não existe mais.',
  'That question was already answered. Reload the page.': 'Essa pergunta já foi respondida. Recarregue a página.',
  'Interview practice': 'Treino de entrevista',
  'First call with HR': 'Primeira conversa com o RH',
  'Technical interview': 'Entrevista técnica',
  'With the manager': 'Com o gestor',
  'As the posting': 'O do anúncio',
  'Practice is always for one job. Open a job and choose "Practice the interview".':
    'O treino é sempre para uma vaga. Abra uma vaga e escolha "Treinar a entrevista".',
  'Go to your matches': 'Ir para suas vagas',
  '{n} questions': ['{n} pergunta', '{n} perguntas'],
  Start: 'Começar',
  Length: 'Duração',
  'It needs an AI model. {link}.': 'Precisa de um modelo de IA. {link}.',
  'Add one in Settings': 'Adicione um em Configurações',
  'Delete for good?': 'Apagar para sempre?',
  Delete: 'Apagar',
  'See the review': 'Ver a avaliação',
  'Continue##a practice': 'Continuar',
  '{done} of {total} answered': '{done} de {total} respondidas',
  '{n} answers kept': ['{n} resposta guardada', '{n} respostas guardadas'],
  'Your practices for this job': 'Seus treinos para esta vaga',
  'That was the last question': 'Essa foi a última pergunta',
  'You skipped every question, so there is nothing to review.':
    'Você pulou todas as perguntas, então não há nada para avaliar.',
  'Answer as you would say it aloud': 'Responda como diria em voz alta',
  'Question {n} of {total}': 'Pergunta {n} de {total}',
  'The whole interview': 'A entrevista inteira',
  'Work on this before the interview': 'Trabalhe isto antes da entrevista',
  'What they may notice is missing': 'O que eles podem notar que falta',
  'No general comments. Open each question to see its review.':
    'Sem comentários gerais. Abra cada pergunta para ver a avaliação.',
  'What they want to know: {why}': 'O que eles querem saber: {why}',
  'Answer it now': 'Responder agora',
  'Reading your answer…': 'Lendo sua resposta…',
  'No longer kept': 'Não está mais guardada',
  'Kept for the day of the interview': 'Guardada para o dia da entrevista',
  'Keep this answer': 'Guardar esta resposta',
  'You skipped this one.': 'Você pulou esta.',
  'What worked': 'O que funcionou',
  'Change this first': 'Mude isto primeiro',
  'The review left this answer out. Try it again to get one.':
    'A avaliação deixou esta resposta de fora. Tente de novo para receber uma.',
  'Your answer, stronger': 'Sua resposta, mais forte',
  'The answer you kept': 'A resposta que você guardou',
  'Your review': 'Sua avaliação',
  'Practice again': 'Treinar de novo',
  Questions: 'Perguntas',
  'Get ready for the interview': 'Prepare-se para a entrevista',
  'Answer likely questions for this job and see how to answer them better.':
    'Responda perguntas prováveis para esta vaga e veja como responder melhor.',
  'Your background, why this job, what you expect': 'Sua trajetória, por que esta vaga e o que você espera',
  'How you used what they ask for, and what you decided': 'Como você usou o que pedem e o que decidiu',
  'How you work, and what you would do in the role': 'Como você trabalha e o que faria no cargo',
  'Your answers are saved': 'Suas respostas ficam salvas',
  'All practices': 'Todas as práticas',
  'Review##noun': 'Revisão',
  'One to two minutes is a good length for most answers.':
    'De um a dois minutos é uma boa duração para a maioria das respostas.',
  'Answer (Enter)': 'Responder (Enter)',
  'Enter to answer, Shift+Enter for a new line. Every answer is saved.':
    'Enter para responder, Shift+Enter para uma nova linha. Cada resposta fica salva.',
  Interviewer: 'Entrevistador',
  'The interviewer is thinking': 'O entrevistador está pensando',
  'Say it again, better': 'Diga de novo, melhor',
  'About {n} s aloud': 'Cerca de {n} s em voz alta',
  'About {n} min aloud': 'Cerca de {n} min em voz alta',
  'Reading the posting and your CV. This can take a minute.': 'Lendo a vaga e seu CV. Pode levar um minuto.',
  '{n} of {total}': '{n} de {total}',
  'Finish##practice': 'Terminar',
  'Skipped##question': 'Pulada',
  'Try again##answer': 'Tentar de novo',
  'Kept##answer': 'Guardada',
  Hint: 'Dica',
  'Why they ask': 'Motivo',
  'Reading your answers. This can take a minute.': 'Lendo suas respostas. Pode levar um minuto.',
  'That was my last question. Shall we look at how it went?': 'Essa foi minha última pergunta. Vamos ver como foi?',
  Feedback: 'Comentários',
  'Keep my answer': 'Guardar minha resposta',
  'Answering it now': 'Respondendo agora',
  'Another try': 'Outra tentativa',
  'Who are you meeting?': 'Com quem você vai falar?',
  'It asks likely questions for this job, one at a time, then shows you how to answer them better.':
    'Faz perguntas prováveis para esta vaga, uma de cada vez, e depois mostra como respondê-las melhor.',
  'Press to let it go': 'Pressione para remover',
  'Keep it for the day of the interview': 'Guarde para o dia da entrevista',
  'Go through the answers': 'Ver as respostas uma a uma',
  'Back to the overview': 'Voltar ao resumo',
  'Next question': 'Próxima pergunta',
  'Practice the interview': 'Treinar a entrevista',
  'That job search no longer exists.': 'Essa busca de vagas não existe mais.',
  'Change to "{name}"': 'Mudança em «{name}»',
  'Nothing would change.': 'Nada mudaria.',
  'Applied. {review}.': 'Aplicado. {review}.',
  'Apply this change': 'Aplicar esta mudança',
  'Where it searches stays as it is.': 'Onde busca continua igual.',
  'Saved. It looks in {places}. {review}.': 'Salvo. Busca em {places}. {review}.',
  'First describe the job you want, in a few words.': 'Primeiro descreva a vaga que você quer, em poucas palavras.',
  'Target saved. It looks in {places}; change that under Where you can work.':
    'Objetivo salvo. Busca em {places}; mude isso em Onde você pode trabalhar.',
  'Say where you live and where to look': 'Diga onde você mora e onde procurar',
  'Your country decides which job boards and offices are within reach, and the currency you are paid in. Then pick the job boards to search. You say which places you want to work in later.':
    'Seu país define quais sites e escritórios estão ao seu alcance e em que moeda você recebe. Depois você escolhe em quais sites procurar. Os lugares onde quer trabalhar você diz mais adiante.',
  'Your country and job boards are saved.': 'Seu país e seus sites de vagas foram salvos.',
  'Changes here are saved as you make them.': 'As alterações desta página são salvas sozinhas.',
  'Jobs in every country. No account needed.': 'Vagas de todos os países. Não precisa de conta.',
  'Searches with your own LinkedIn account, in a browser window you sign in to.':
    'Procura com a sua própria conta do LinkedIn, numa janela do navegador em que você entra.',
  'Jobs in your country.': 'Vagas no seu país.',
  'Jobs in your country. Opens a browser window while it searches.':
    'Vagas no seu país. Abre uma janela do navegador enquanto procura.',
  'Tech jobs in Latin America.': 'Vagas de tecnologia na América Latina.',
  'Remote jobs, mostly in tech.': 'Vagas remotas, principalmente de tecnologia.',
  'Careers pages of companies you list under Settings.':
    'Páginas de carreiras das empresas que você listar em Configurações.',
  'Choose at least one job board.': 'Escolha pelo menos um site de vagas.',
  'Job boards to search': 'Sites de vagas onde procurar',
  'Untick the ones you do not want. You can change them later under Settings.':
    'Desmarque os que não quiser. Você pode mudá-los depois em Configurações.',
  City: 'Cidade',
  'Office and hybrid jobs are looked for in your city. You can add other places for each target job.':
    'As vagas presenciais e híbridas são procuradas na sua cidade. Você pode adicionar outros lugares em cada vaga-alvo.',
  'New target jobs look for office and hybrid jobs here. Each target keeps its own places.':
    'As novas vagas-alvo procuram aqui vagas presenciais e híbridas. Cada alvo guarda os seus próprios lugares.',
  'How to make it good': 'Como fazer bem',
  'Put in everything, not only jobs: side projects, freelance work, teaching, volunteering. The profile is a pool; each application takes only what fits the job.':
    'Coloque tudo, não só empregos: projetos pessoais, freelas, aulas, voluntariado. O perfil é um acervo; cada candidatura usa só o que combina com a vaga.',
  'Give each job a few short lines, one thing you did per line, with numbers where you have them: people served, time saved, team size, results.':
    'Dê a cada emprego algumas linhas curtas, uma coisa que você fez por linha, com números quando tiver: pessoas atendidas, tempo economizado, tamanho da equipe, resultados.',
  'Name the tools and methods inside those lines, and group your skills by kind (tools, languages, people skills).':
    'Cite as ferramentas e métodos dentro dessas linhas, e agrupe suas habilidades por tipo (ferramentas, idiomas, habilidades com pessoas).',
  'Write a one-line headline that says what you are and what you are aiming for.':
    'Escreva um título de uma linha que diga o que você é e aonde quer chegar.',
  'Give each language an honest level, like B2 or C1. Forms and job ads ask for it.':
    'Dê a cada idioma um nível honesto, como B2 ou C1. Formulários e anúncios pedem isso.',
  'Make one target per kind of job, and have several. Include jobs you could land soon, not only the one you most want.':
    'Faça um alvo para cada tipo de vaga, e tenha vários. Inclua vagas que você conseguiria logo, não só a que você mais quer.',
  'Describe each one in two or three sentences: the role, your level, what you would like in it and what you do not want (sales, night shifts, senior roles).':
    'Descreva cada um em duas ou três frases: o cargo, seu nível, o que você gostaria e o que não quer (vendas, turno da noite, cargos sênior).',
  'Check the job titles it keeps. Ads name the same job in many ways, in English and in Spanish, so a long list (15 to 30) finds much more.':
    'Confira os títulos de vaga que ele mantém. Os anúncios chamam a mesma vaga de muitas formas, em inglês e em espanhol, então uma lista longa (de 15 a 30) encontra muito mais.',
  'Add words to leave out, like senior, lead or sales. The more you add, the cleaner your matches.':
    'Adicione palavras para deixar de fora, como senior, lead ou vendas. Quanto mais você adicionar, mais limpas as suas vagas.',
  'Leave remote work open for the regions you can work from, and add your city for office jobs.':
    'Deixe o trabalho remoto aberto para as regiões de onde você pode trabalhar, e adicione sua cidade para vagas presenciais.',
  'Once matches come in, mark the ones you like and skip the rest: the ranking learns from it.':
    'Quando as vagas chegarem, marque as que você gosta e descarte o resto: a ordem aprende com isso.',
  'Only PDFs, Word files and pictures can be added as files.':
    'Só é possível adicionar como arquivos PDFs, arquivos do Word e imagens.',
  'Write the first draft with an online chat': 'Escreva o primeiro rascunho com um chat online',
  'Or paste your CV or a few notes about your work here':
    'Ou cole aqui seu currículo ou algumas notas sobre seu trabalho',
  'Notes about your work': 'Notas sobre seu trabalho',
  'Paste the whole answer from the chat here': 'Cole aqui a resposta completa do chat',
  'Answer from the chat': 'Resposta do chat',
  'Only PDFs and Word files can go into a copied prompt.': 'Num prompt copiado só podem ir PDFs e arquivos do Word.',
  'Wait until your files are read.': 'Espere até que seus arquivos sejam lidos.',
  'Add your CV or write a few notes first.': 'Primeiro adicione seu currículo ou escreva algumas notas.',
  'Prompt copied. Paste it into the chat.': 'Prompt copiado. Cole-o no chat.',
  'Your draft is ready beside this chat. Check each part, correct what is wrong and save it.':
    'Seu rascunho está pronto ao lado deste chat. Confira cada parte, corrija o que estiver errado e salve.',
  'Use an online chat': 'Usar um chat online',
  'No AI model here, or only a free one? Any chat you already use can write the first draft: ChatGPT, Claude or Gemini, free plans too. You copy one prompt there and paste its answer back.':
    'Não tem um modelo de IA aqui, ou só um gratuito? Qualquer chat que você já usa pode escrever o primeiro rascunho: ChatGPT, Claude ou Gemini, também nos planos gratuitos. Você copia um prompt lá e cola a resposta aqui.',
  'Add your CV': 'Adicione seu currículo',
  'Add a PDF or Word file': 'Adicionar um PDF ou arquivo do Word',
  'Copy the prompt and paste it into the chat': 'Copie o prompt e cole-o no chat',
  'Your email, phone and links are left out of it; the app fills them in.':
    'Seu e-mail, telefone e links ficam de fora; o app os preenche.',
  'Paste its answer here': 'Cole a resposta aqui',
  'No AI model, or only a free one?': 'Sem modelo de IA, ou só um gratuito?',
  'Write the first draft with ChatGPT, Claude or another online chat you already use.':
    'Escreva o primeiro rascunho com o ChatGPT, o Claude ou outro chat online que você já usa.',
  'There is no saved profile yet. Build it under Your CV.': 'Ainda não há um perfil salvo. Monte-o em Seu currículo.',
  'Your profile file': 'O arquivo do seu perfil',
  'Your saved profile as a JSON file: a copy to keep, or to load on another computer (Your CV, Upload a JSON file).':
    'Seu perfil salvo como arquivo JSON: uma cópia para guardar ou para carregar em outro computador (Seu currículo, Enviar um arquivo JSON).',
  'Export profile as JSON': 'Exportar o perfil como JSON',
  'Every question already has an answer.': 'Todas as perguntas já têm resposta.',
  'Reading your profile…': 'Lendo seu perfil…',
  'Your profile does not answer the empty questions. They are yours to fill in.':
    'Seu perfil não responde às perguntas vazias. Essas ficam para você preencher.',
  'The everyday model answers what your profile shows. Personal choices, pay and papers stay empty.':
    'O modelo do dia a dia responde o que seu perfil mostra. Escolhas pessoais, salário e documentos ficam vazios.',
  'Fill from my profile': 'Preencher com meu perfil',
  '{n} answers filled in from your profile. Check them and save.': [
    '{n} resposta preenchida com seu perfil. Confira e salve.',
    '{n} respostas preenchidas com seu perfil. Confira e salve.',
  ],
  'Describe the job you want': 'Descreva a vaga que você quer',
  'Copy the prompt into the AI chat': 'Copie o prompt no chat de IA',
  'For your field': 'Para a sua área',
  'Fill from my profile also adds the questions forms ask people in your field, answered where your CV can.':
    'Preencher com meu perfil também adiciona as perguntas que os formulários fazem na sua área, respondidas onde o seu CV permite.',
  'Your profile has nothing more for these. Pay, start date and papers are yours to fill in.':
    'Seu perfil não tem mais nada para estes. Salário, data de início e documentos ficam para você preencher.',
  'Takes your English level, links and country from your profile. Pay, start date and papers stay yours.':
    'Pega do seu perfil o seu nível de inglês, seus links e seu país. Salário, data de início e documentos ficam com você.',
  '{n} questions for your field added.': [
    '{n} pergunta da sua área adicionada.',
    '{n} perguntas da sua área adicionadas.',
  ],
  'Backups saved': 'Backups salvos',
  'For example E:\\Backups\\jobs or /media/usb/jobs': 'Por exemplo E:\\Backups\\vagas ou /media/usb/vagas',
  'No backup made yet.': 'Nenhum backup feito ainda.',
  'The last backup failed ({when}): {error}': 'O último backup falhou ({when}): {error}',
  'Last backup: {when}, {file}': 'Último backup: {when}, {file}',
  'Database backed up.': 'Backup do banco de dados feito.',
  Backups: 'Backups',
  'A copy of everything the app keeps (jobs, ratings, profile, settings), saved after a search at most once a day. Pick a folder on another drive, a USB stick or a synced cloud folder.':
    'Uma cópia de tudo o que o app guarda (vagas, avaliações, perfil, configurações), feita depois de uma busca, no máximo uma vez por dia. Escolha uma pasta em outro disco, um pendrive ou uma pasta sincronizada na nuvem.',
  'Backup folder': 'Pasta de backups',
  'Copies to keep': 'Cópias a manter',
  'Older copies in that folder are removed. Other files there are left alone.':
    'As cópias mais antigas nessa pasta são apagadas. Os outros arquivos não são tocados.',
  'Back up now': 'Fazer backup agora',
  'To go back to a copy: quit the app, put the copy in its data folder in place of jobs.db (named jobs.db), and delete jobs.db-wal and jobs.db-shm if they are there.':
    'Para voltar a uma cópia: feche o app, coloque a cópia na pasta de dados dele no lugar de jobs.db (com o nome jobs.db) e apague jobs.db-wal e jobs.db-shm se existirem.',
  'That code is not right. Look again in Settings on the computer.':
    'Esse código não está certo. Veja de novo em Configurações, no computador.',
  'Too many wrong codes. Wait ten minutes and try again.':
    'Códigos errados demais. Espere dez minutos e tente de novo.',
  'This can only be changed on the computer the app runs on.': 'Isso só pode ser mudado no computador onde o app roda.',
  'Open the app': 'Abrir o app',
  'Open the app on this device': 'Abrir o app neste dispositivo',
  'Type the pairing code shown on the computer, in Settings under Other devices. This device then stays signed in.':
    'Digite o código de pareamento que aparece no computador, em Configurações, em Outros dispositivos. Depois este dispositivo fica conectado.',
  'Pairing code': 'Código de pareamento',
  'You are on another device. These can only be changed on the computer itself.':
    'Você está em outro dispositivo. Isso só pode ser mudado no próprio computador.',
  'Make a new code? Every device signed in now has to type the new one.':
    'Criar um código novo? Cada dispositivo conectado vai ter que digitar o novo.',
  'New code made. Other devices were signed out.': 'Código novo criado. Os outros dispositivos foram desconectados.',
  'Open on the other device': 'Abra no outro dispositivo',
  'This computer is not connected to a network right now.': 'Este computador não está conectado a uma rede agora.',
  'Typed once on each device, which then stays signed in.':
    'Digitado uma vez em cada dispositivo, que depois fica conectado.',
  'Signed in: {devices}': 'Conectados: {devices}',
  'No device signed in yet.': 'Nenhum dispositivo conectado ainda.',
  'New code': 'Código novo',
  'Let devices on my network open the app': 'Deixar que os dispositivos da minha rede abram o app',
  Port: 'Porta',
  'The first time, Windows may ask whether Node.js can use the network: allow it on private networks.':
    'Na primeira vez, o Windows pode perguntar se o Node.js pode usar a rede: permita em redes privadas.',
  'Other devices': 'Outros dispositivos',
  'Open the app from your phone or another computer on the same network, while it runs here. Turn it on only on a network you trust, like your home Wi-Fi: what the app shows travels over it without its own encryption.':
    'Abra o app pelo celular ou outro computador na mesma rede, enquanto ele roda aqui. Ative só numa rede de confiança, como o Wi-Fi de casa: o que o app mostra passa por ela sem criptografia própria.',
  'Only jobs in {country}': 'Só vagas em {country}',
};
