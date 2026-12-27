// Starting points for new projects.
//
// A document is d(title, synopsis, text, options). A folder is f(name, children).
// ref(name, children) is a folder of working material that is left out when compiling.
// Inside a folder, documents come before subfolders; at the top level, loose
// documents come after the folders.
(function () {
    const d = (title, synopsis = '', html = '', o = {}) => Object.assign({ title, synopsis, html }, o);
    const f = (name, items) => ({ name, items });
    const ref = (name, items) => ({ name, items, extra: true });
    // Paragraphs with an element type: p('scene', 'INT. KITCHEN - DAY', 'action', '...')
    const p = (...a) => {
        let s = '';
        for (let i = 0; i < a.length; i += 2) s += `<p data-el="${a[i]}">${a[i + 1]}</p>`;
        return s;
    };
    const text = (...lines) => lines.map(l => `<p>${l}</p>`).join('');
    const h = (t) => `<h3>${t}</h3>`;
    const list = (...items) => `<ul>${items.map(i => `<li>${i}</li>`).join('')}</ul>`;
    const about = (...lines) => d('About this template', 'How to use it. Never included when compiling.', lines.map(l => `<p>${l}</p>`).join(''), { extra: true });

    const person = (name, hint) => d(name, hint, h('Role in the story') + '<p><br></p>' + h('Wants') + '<p><br></p>' + h('Needs') + '<p><br></p>' + h('Flaw or wound') + '<p><br></p>' + h('Appearance and voice') + '<p><br></p>');
    const place = (name, hint) => d(name, hint, h('What it looks like') + '<p><br></p>' + h('Sounds and smells') + '<p><br></p>' + h('What happens here') + '<p><br></p>');
    const people = ref('Characters', [person('Protagonist', 'What they want, and what they actually need.'), person('Antagonist', 'Why they believe they are right.')]);
    const places = ref('Places', [place('Main setting', 'Where most of the story happens.')]);
    const research = ref('Research', [d('Sources'), d('Loose ideas')]);
    const chapters = (from, to, words) => Array.from({ length: to - from + 1 }, (_, i) => d(`Chapter ${from + i}`, '', '', words ? { target: words } : {}));

    // What the Compile window starts with.
    const BOOK = { format: 'pdf', template: 'classic', includeFolderNames: false };
    const PARTS = { format: 'pdf', template: 'classic', includeFolderNames: true };
    const PAGE = { format: 'pdf', template: 'format', includeFolderNames: false, includeDocTitles: false };
    const script = (format, extra = {}) => Object.assign({ format, compile: PAGE }, extra);

    const LIST = [
        /* ---------- Blank ---------- */
        { group: 'Blank', name: 'Blank', icon: 'file', hint: 'One empty document', items: [d('Untitled')] },

        /* ---------- Fiction ---------- */
        {
            group: 'Fiction', name: 'Novel', icon: 'book', hint: 'Chapters, characters, places, research', compile: BOOK, items: [
                f('Manuscript', [
                    d('Chapter 1', 'Who are we with, and what is about to change for them?'),
                    d('Chapter 2', 'What goes wrong first?'),
                    d('Chapter 3', 'What choice can’t be taken back?')]),
                people, places, research]
        },
        {
            group: 'Fiction', name: 'Novel (with Parts)', icon: 'library', hint: 'Parts that hold chapters', compile: PARTS, items: [
                f('Part One', [d('Chapter 1', 'The world as it is, and the crack in it.'), d('Chapter 2'), d('Chapter 3', 'The door closes behind them.')]),
                f('Part Two', [d('Chapter 4'), d('Chapter 5', 'Everything they believed turns over.'), d('Chapter 6')]),
                f('Part Three', [d('Chapter 7'), d('Chapter 8', 'The last confrontation.'), d('Chapter 9', 'What is different now?')]),
                people, places, research]
        },
        {
            group: 'Fiction', name: 'Short Story', icon: 'scroll', hint: 'Beginning, middle, end', compile: Object.assign({}, BOOK, { includeDocTitles: false }), items: [
                f('Story', [d('Opening', 'Start as late as you can.'), d('Middle', 'Make it harder.'), d('Ending', 'What has changed?')]),
                ref('Notes', [d('Characters'), d('Loose ideas'), d('Where to submit')])]
        },
        {
            group: 'Fiction', name: 'Novella', icon: 'book-open', hint: 'Ten chapters, 30,000 words', compile: BOOK, items: [
                f('Manuscript', chapters(1, 10, 3000)), people, research]
        },
        {
            group: 'Fiction', name: 'Three-Act Novel', icon: 'triangle', hint: 'Acts with their turning points', compile: PARTS, items: [
                f('Act One', [d('Opening', 'Ordinary life, with something missing.'), d('Inciting incident', 'The event that can’t be ignored.'), d('First turning point', 'They commit. No way back.')]),
                f('Act Two', [d('Rising trouble', 'New allies, new enemies, first failures.'), d('Midpoint', 'A win or a loss that changes the goal.'), d('Closing in', 'The opposition gets organized.'), d('Second turning point', 'The lowest moment.')]),
                f('Act Three', [d('Regrouping', 'What they finally understand.'), d('Climax', 'The choice only they can make.'), d('Resolution', 'The new ordinary.')]),
                people, places, research]
        },
        {
            group: 'Fiction', name: 'Hero’s Journey', icon: 'compass', hint: 'Twelve stages, from call to return', compile: PARTS, items: [
                f('Departure', [d('The ordinary world', 'Life before.'), d('The call to adventure', 'What arrives and upsets everything?'), d('Refusal of the call', 'What are they afraid of?'), d('Meeting the mentor', 'Who gives them what they need to begin?'), d('Crossing the threshold', 'They leave the known world.')]),
                f('Initiation', [d('Tests, allies, enemies', 'They learn the rules here.'), d('Approach to the inmost cave', 'Preparing for the worst.'), d('The ordeal', 'They face death, or something like it.'), d('The reward', 'What do they win?')]),
                f('Return', [d('The road back', 'The consequences catch up.'), d('The resurrection', 'One last test of who they have become.'), d('Return with the elixir', 'What do they bring home?')]),
                people, places, research]
        },
        {
            group: 'Fiction', name: 'Fifteen-Beat Novel', icon: 'activity', hint: 'A beat sheet with word targets', compile: BOOK, items: [
                f('Beats', [
                    ['Opening image', 'A snapshot of life before.', 800], ['Theme stated', 'Someone says what this story is about.', 800], ['Set-up', 'Everything that needs fixing.', 6400],
                    ['Catalyst', 'Life changes in one moment.', 800], ['Debate', 'Should they go?', 5600], ['Break into two', 'They choose the new world.', 800],
                    ['B story', 'The relationship that carries the theme.', 800], ['Fun and games', 'The promise of the premise.', 20000], ['Midpoint', 'False victory or false defeat.', 800],
                    ['Bad guys close in', 'Pressure outside, cracks inside.', 16000], ['All is lost', 'Something dies.', 800], ['Dark night of the soul', 'Why it happened.', 5600],
                    ['Break into three', 'The answer.', 800], ['Finale', 'They prove they have changed.', 19200], ['Final image', 'The opposite of the opening.', 800]
                ].map(([t, s, n]) => d(t, s, '', { target: n }))),
                people, places, research]
        },
        {
            group: 'Fiction', name: 'Snowflake Method', icon: 'snowflake', hint: 'Grow one sentence into a novel', compile: BOOK, items: [
                f('Manuscript', chapters(1, 3)),
                ref('Planning', [
                    d('Step 1: One sentence', 'The whole novel in under 25 words.'), d('Step 2: One paragraph', 'Set-up, three disasters, ending. One sentence each.'),
                    d('Step 3: Characters', 'A page for each: name, goal, conflict, what they learn.'), d('Step 4: One page', 'Expand each sentence of the paragraph into its own paragraph.'),
                    d('Step 5: Character stories', 'Tell the story from each main character’s side.'), d('Step 6: Four pages', 'Expand the one-page plot.'),
                    d('Step 7: Character charts', 'Everything there is to know about each person.'), d('Step 8: Scene list', 'One line for every scene. Then make a document for each.')]),
                people, places]
        },
        {
            group: 'Fiction', name: 'Mystery or Crime', icon: 'fingerprint', hint: 'Suspects, clues and a timeline', compile: BOOK, items: [
                f('Manuscript', [d('Chapter 1', 'The crime, or the body.'), d('Chapter 2', 'The detective takes the case.'), d('Chapter 3', 'First suspect, first lie.')]),
                ref('The Case', [
                    d('What really happened', 'The crime from the culprit’s side, step by step.'), d('Timeline', 'Hour by hour: where was everyone?'),
                    d('Clues', 'What it is, where it appears, what it seems to mean, what it means.'), d('Red herrings', 'What misleads the reader, and how it is explained.')]),
                ref('Suspects', [d('Suspect 1', '', h('Motive') + '<p><br></p>' + h('Means') + '<p><br></p>' + h('Opportunity') + '<p><br></p>' + h('What they are hiding') + '<p><br></p>'), d('Suspect 2'), d('Suspect 3')]),
                ref('Characters', [person('Detective', 'What does this case cost them?'), person('Victim', 'Who were they really?')]), research]
        },
        {
            group: 'Fiction', name: 'Romance', icon: 'heart', hint: 'Two leads and their story beats', compile: BOOK, items: [
                f('Manuscript', [
                    d('The meeting', 'How do they collide?'), d('No way', 'Why this can’t work.'), d('Forced together', 'What keeps them in the same place?'),
                    d('First sparks', 'They see each other differently.'), d('Falling', 'Doubts fade.'), d('Midpoint', 'Closer than ever. What are they not saying?'),
                    d('Retreat', 'Old fears return.'), d('The break-up', 'It falls apart.'), d('Alone', 'What each one learns.'), d('The grand gesture', 'Someone risks everything.'), d('Together', 'The happy ending, and why it will last.')]),
                ref('Characters', [person('Lead 1', 'What makes them believe love isn’t for them?'), person('Lead 2', 'What do they see that no one else sees?')]), places, research]
        },
        {
            group: 'Fiction', name: 'Fantasy or Sci-Fi', icon: 'wand-sparkles', hint: 'A novel with a world bible', compile: BOOK, items: [
                f('Manuscript', [d('Prologue'), d('Chapter 1'), d('Chapter 2'), d('Chapter 3')]), people,
                { name: 'World', extra: true, items: [
                    d('The premise', 'What is different about this world?'), d('Map notes'), d('History and timeline'), d('Glossary and names'),
                    f('Peoples', [d('First culture', 'Beliefs, customs, conflicts, food, clothes.')]),
                    f('Rules', [d('Magic or technology', 'What can it do? What does it cost? What can’t it do?'), d('Law and power', 'Who is in charge, and who wants to be?')]),
                    f('Places', [place('Capital'), place('Borderland')])] },
                research]
        },
        {
            group: 'Fiction', name: 'Series Bible', icon: 'layers', hint: 'Keep several books consistent', compile: PARTS, items: [
                f('Book One', [d('Chapter 1'), d('Chapter 2')]), f('Book Two', [d('Chapter 1')]), f('Book Three', [d('Chapter 1')]),
                ref('Series Bible', [d('Series arc', 'The question that runs through every book.'), d('Timeline'), d('Continuity', 'Facts to keep straight: ages, dates, scars, who knows what.'), d('Threads to resolve')]), people, places]
        },
        {
            group: 'Fiction', name: '50,000-Word Month', icon: 'calendar-days', hint: 'Thirty days, 1,667 words a day', compile: BOOK, items: [
                ...[1, 2, 3, 4].map(w => f(`Week ${w}`, Array.from({ length: w === 4 ? 9 : 7 }, (_, i) => d(`Day ${(w - 1) * 7 + i + 1}`, '', '', { target: 1667 })))),
                ref('Planning', [d('Premise'), d('Characters'), d('Things to fix later', 'Write it down here and keep going.')])]
        },
        {
            group: 'Fiction', name: 'Children’s Picture Book', icon: 'baby', hint: 'Thirty-two pages, spread by spread', compile: Object.assign({}, BOOK, { includeDocTitles: true }), items: [
                f('Pages', [d('Page 1: Title page'), d('Pages 2–3: Copyright and dedication'), ...Array.from({ length: 14 }, (_, i) => d(`Pages ${4 + i * 2}–${5 + i * 2}`, i === 0 ? 'Meet the character.' : i === 13 ? 'The last page turn. Surprise or comfort them.' : '', '', { target: 40 })), d('Page 32: Closing page')]),
                ref('Notes', [d('Art notes', 'Only what the words don’t say.'), d('Read-aloud test')])]
        },

        /* ---------- Non-fiction ---------- */
        {
            group: 'Non-fiction', name: 'General Non-Fiction', icon: 'book-text', hint: 'Introduction, parts, sources', compile: PARTS, items: [
                f('Part One', [d('Introduction', 'The question this book answers, and who it is for.'), d('Chapter 1'), d('Chapter 2')]),
                f('Part Two', [d('Chapter 3'), d('Chapter 4')]),
                ref('Research', [d('Sources'), d('Interview notes'), d('Facts to check')]),
                d('Conclusion', 'What should the reader do now?'), d('Acknowledgements')]
        },
        {
            group: 'Non-fiction', name: 'General Non-Fiction (LaTeX)', icon: 'sigma', hint: 'Compiles to a .tex file', compile: { format: 'tex', template: 'classic', includeFolderNames: true }, items: [
                f('Part One', [d('Introduction'), d('Chapter 1', '', h('A section') + text('Headings inside a document become sections.')), d('Chapter 2')]),
                f('Part Two', [d('Chapter 3')]),
                ref('Research', [about('Compile creates a complete LaTeX book: folders become parts, documents become chapters, and headings become sections.', 'Bold, italics, lists and block quotations are converted, and special characters such as &amp; and % are escaped. Open the .tex file in your LaTeX editor to typeset it and add equations or a bibliography.'), d('Sources')]),
                d('Conclusion')]
        },
        {
            group: 'Non-fiction', name: 'Memoir', icon: 'camera', hint: 'Scenes from a life, by period', compile: PARTS, items: [
                f('Before', [d('Opening scene', 'One moment that holds the whole story.'), d('Where I came from')]), f('The Turn', [d('The day it changed'), d('What I did next')]), f('After', [d('What I understand now')]),
                ref('Memory Bank', [d('Timeline'), d('People', 'Who might object? Who should read it first?'), d('Photographs and letters'), d('Questions to ask family')])]
        },
        {
            group: 'Non-fiction', name: 'Biography', icon: 'user-round', hint: 'A life, with sources to match', compile: BOOK, items: [
                f('Manuscript', [d('Prologue', 'A defining moment.'), d('Early years'), d('Rise'), d('Crisis'), d('Later years'), d('Legacy')]),
                ref('Research', [d('Chronology'), d('Interviews'), d('Archives and letters'), d('Conflicting accounts')])]
        },
        {
            group: 'Non-fiction', name: 'Self-Help or How-To', icon: 'lightbulb', hint: 'A promise, steps and exercises', compile: BOOK, items: [
                f('Book', [d('Introduction', 'The reader’s problem, and your promise.'), ...[1, 2, 3, 4, 5].map(n => d(`Step ${n}`, 'One idea, one story, one exercise.', h('The idea') + '<p><br></p>' + h('A story') + '<p><br></p>' + h('Try this') + '<p><br></p>')), d('Keeping it going')]),
                ref('Notes', [d('Ideal reader'), d('Case studies'), d('Sources')])]
        },
        {
            group: 'Non-fiction', name: 'Book Proposal', icon: 'briefcase', hint: 'What agents and publishers ask for', compile: BOOK, items: [
                f('Proposal', [d('Overview', 'The hook, the need, and why now.'), d('Target audience'), d('About the author', 'Why you?'), d('Comparable titles', 'Three to five recent books, and how yours differs.'), d('Marketing and platform'), d('Chapter outline', 'A paragraph for each chapter.'), d('Sample chapter')]),
                ref('Submissions', [d('Agents and editors'), d('Query letter')])]
        },
        {
            group: 'Non-fiction', name: 'Article or Feature', icon: 'newspaper', hint: 'Lede to kicker, with interviews', compile: Object.assign({}, BOOK, { format: 'docx', includeDocTitles: false }), items: [
                f('Article', [d('Lede', 'Make them read the second sentence.'), d('Nut graf', 'What this is about and why it matters now.'), d('Body'), d('Kicker', 'An ending that lands.')]),
                ref('Reporting', [d('Pitch'), d('Interviews'), d('Quotes'), d('Fact-check list')])]
        },

        /* ---------- Academic ---------- */
        {
            group: 'Academic', name: 'Essay (Chicago Style)', icon: 'graduation-cap', hint: 'Title page, notes, bibliography', format: 'chicago', compile: PAGE, items: [
                f('Essay', [
                    d('Title page', '', '<p data-el="center"><br></p>'.repeat(7) + p('title', 'ESSAY TITLE', 'center', '<br>', 'center', '<br>', 'center', '<br>', 'center', 'Your Name', 'center', 'Course Number: Course Title', 'center', 'Date')),
                    d('Essay', '', p('body', 'Introduce the subject and end this paragraph with your thesis. Mark a source with a number in brackets, like this. [1]', 'heading', 'First Section', 'body', 'Develop the first point.', 'quote', 'Set quotations of five lines or more as a block, without quotation marks. [2]', 'heading', 'Conclusion', 'body', 'Return to the thesis, and say what follows from it.'), { pageBreak: true }),
                    d('Notes', '', p('title', 'Notes', 'body', '1. First Name Last Name, <i>Title of Book</i> (City: Publisher, Year), 45.', 'body', '2. First Name Last Name, “Title of Article,” <i>Journal</i> 12, no. 3 (Year): 101.'), { pageBreak: true }),
                    d('Bibliography', '', p('title', 'Bibliography', 'reference', 'Last Name, First Name. <i>Title of Book</i>. City: Publisher, Year.', 'reference', 'Last Name, First Name. “Title of Article.” <i>Journal</i> 12, no. 3 (Year): 98–120.'), { pageBreak: true })]),
                ref('Notes and Research', [about('Double-spaced Times New Roman with one-inch margins and page numbers at the top right, following the Chicago Manual of Style’s notes and bibliography system for student papers.', 'Choose paragraph styles such as Heading, Block quotation and Reference entry from the style menu above the page.', 'Notes are numbered by hand and collected on the Notes page. Check your instructor’s requirements before you hand it in.'), d('Outline'), d('Sources')])]
        },
        {
            group: 'Academic', name: 'Paper (APA)', icon: 'flask-conical', hint: 'Seventh edition student paper', format: 'apa', compile: PAGE, items: [
                f('Paper', [
                    d('Title page', '', '<p data-el="center"><br></p>'.repeat(3) + p('title', 'Title of the Paper in Title Case', 'center', '<br>', 'center', 'Your Name', 'center', 'Department, University', 'center', 'Course Number: Course Name', 'center', 'Instructor Name', 'center', 'Due Date')),
                    d('Abstract', 'Often not required for student papers.', p('heading', 'Abstract', 'flush', 'Summarize the problem, method, results and conclusions in 250 words or fewer.'), { pageBreak: true, target: 250 }),
                    d('Introduction', '', p('title', 'Title of the Paper in Title Case', 'body', 'State the problem and why it matters. Cite sources by author and year (Author, 2024).'), { pageBreak: true }),
                    d('Method', '', p('heading', 'Method', 'subheading', 'Participants', 'body', 'Who took part, and how were they chosen?', 'subheading', 'Procedure', 'body', 'What was done, in enough detail to repeat it.')),
                    d('Results', '', p('heading', 'Results', 'body', 'Report the findings without interpreting them.')),
                    d('Discussion', '', p('heading', 'Discussion', 'body', 'What do the results mean? What are the limits of the study?')),
                    d('References', '', p('heading', 'References', 'reference', 'Author, A. A., &amp; Author, B. B. (2024). Title of the article. <i>Journal Name</i>, <i>12</i>(3), 45–67.', 'reference', 'Author, C. C. (2023). <i>Title of the book</i>. Publisher.'), { pageBreak: true })]),
                ref('Notes and Research', [about('Double-spaced Times New Roman, one-inch margins and page numbers at the top right, following APA’s seventh edition for student papers.', 'Choose Heading, Subheading, Block quotation and Reference entry from the style menu above the page. New sections start on a new page when “Start on a new page” is ticked in the inspector.'), d('Outline'), d('Sources')])]
        },
        {
            group: 'Academic', name: 'Paper (MLA)', icon: 'quote', hint: 'Heading block, works cited', format: 'mla', compile: PAGE, items: [
                f('Paper', [
                    d('Paper', '', p('flush', 'Your Name', 'flush', 'Professor Name', 'flush', 'Course', 'flush', 'Day Month Year', 'title', 'Title of the Paper', 'body', 'Begin with the question, and end the first paragraph with your thesis. Cite the author and page in parentheses (Author 45).', 'body', 'Give each paragraph one job.', 'quote', 'Indent quotations longer than four lines of prose, without quotation marks. (Author 46)')),
                    d('Works Cited', '', p('title', 'Works Cited', 'reference', 'Last Name, First Name. <i>Title of Book</i>. Publisher, Year.', 'reference', 'Last Name, First Name. “Title of Article.” <i>Journal</i>, vol. 12, no. 3, Year, pp. 45–67.'), { pageBreak: true })]),
                ref('Notes and Research', [about('Double-spaced Times New Roman, one-inch margins and page numbers at the top right, following the MLA Handbook. There is no title page.', 'MLA asks for your last name before the page number. After compiling to Word, add it in the header.'), d('Outline'), d('Sources')])]
        },
        {
            group: 'Academic', name: 'Undergraduate Humanities Essay', icon: 'landmark', hint: 'Argument, evidence, counter-argument', format: 'mla', compile: PAGE, items: [
                f('Essay', [
                    d('Introduction', 'Context, question, thesis, route.', p('flush', 'Your Name', 'flush', 'Tutor Name', 'flush', 'Module', 'flush', 'Date', 'title', 'Essay Title or Question', 'body', '<br>'), { target: 200 }),
                    d('First point', 'Claim, evidence, analysis, link.', '', { target: 400 }), d('Second point', 'Claim, evidence, analysis, link.', '', { target: 400 }),
                    d('Counter-argument', 'The best case against you, and your answer.', '', { target: 300 }), d('Conclusion', 'So what?', '', { target: 200 }),
                    d('Bibliography', '', p('title', 'Bibliography', 'reference', 'Last Name, First Name. <i>Title</i>. Publisher, Year.'), { pageBreak: true })]),
                ref('Preparation', [d('Unpacking the question', 'What does each word ask of you?'), d('Reading notes'), d('Quotations'), d('Plan'), d('Final checks', '', list('Does every paragraph support the thesis?', 'Is every quotation cited?', 'Is it within the word limit?', 'Have I read it aloud?'))])]
        },
        {
            group: 'Academic', name: 'Research Proposal', icon: 'microscope', hint: 'Questions, methods, timeline, budget', format: 'apa', compile: PAGE, items: [
                f('Proposal', [
                    d('Title and summary', '', p('title', 'Project Title', 'center', 'Your Name', 'heading', 'Summary', 'body', 'The question, the approach and the expected contribution.'), { target: 250 }),
                    ...[['Background and significance', 'What is known, what is missing, and why it matters.'], ['Research questions', 'Questions, aims or hypotheses.'], ['Literature review', 'Where this work sits.'], ['Methodology', 'Design, data, analysis.'], ['Ethics', 'Consent, risk, data protection.'], ['Timeline', 'Milestones by month.'], ['Budget', 'Costs, with reasons.'], ['Expected outcomes', 'Publications, data, impact.']].map(([t, s]) => d(t, s, p('heading', t.replace(/ (and )?\w/g, m => m.toUpperCase()).replace(/ And /g, ' and '), 'body', '<br>'))),
                    d('References', '', p('heading', 'References', 'reference', 'Author, A. A. (2024). Title of the article. <i>Journal Name</i>, <i>12</i>(3), 45–67.'), { pageBreak: true })]),
                ref('Notes and Research', [d('Call requirements', 'Word limits, criteria, deadline.'), d('Sources'), d('Feedback')])]
        },
        {
            group: 'Academic', name: 'Thesis or Dissertation', icon: 'scroll-text', hint: 'Chapters with sections inside them', compile: Object.assign({}, PARTS, { format: 'docx', template: 'modern' }), items: [
                f('Preliminary Pages', [d('Abstract', '', '', { target: 300 }), d('Acknowledgements')]),
                f('Introduction', [d('Background'), d('Research questions'), d('Structure of the thesis')]), f('Literature Review', [d('Themes'), d('The gap')]),
                f('Methodology', [d('Design'), d('Data collection'), d('Analysis'), d('Ethics')]), f('Results', [d('Findings')]), f('Discussion', [d('Interpretation'), d('Limitations')]), f('Conclusion', [d('Contribution'), d('Future work')]), f('Back Matter', [d('References'), d('Appendix A')]),
                ref('Working Notes', [d('Supervisor meetings'), d('Reading notes'), d('Deadlines')])]
        },
        {
            group: 'Academic', name: 'Lab Report', icon: 'test-tube', hint: 'Aim, method, results, discussion', format: 'apa', compile: PAGE, items: [
                f('Report', [d('Title and aim', '', p('title', 'Title of the Experiment', 'center', 'Your Name and Lab Partners', 'center', 'Date', 'heading', 'Aim', 'body', '<br>')), ...[['Hypothesis', 'What do you expect, and why?'], ['Materials', ''], ['Method', 'Past tense, enough to repeat it.'], ['Results', 'Data, without interpretation.'], ['Discussion', 'What it means, sources of error, improvements.'], ['Conclusion', 'Was the hypothesis supported?'], ['References', '']].map(([t, s]) => d(t, s, p('heading', t, t === 'References' ? 'reference' : 'body', '<br>')))]),
                ref('Lab Notebook', [d('Raw data'), d('Calculations')])]
        },
        {
            group: 'Academic', name: 'Literature Review', icon: 'book-copy', hint: 'Sources grouped by theme', format: 'apa', compile: PAGE, items: [
                f('Review', [d('Introduction', 'Scope, and how you searched.', p('title', 'Title of the Review', 'body', '<br>')), ...['First Theme', 'Second Theme', 'Gaps in the Literature', 'Conclusion'].map(t => d(t, '', p('heading', t, 'body', '<br>'))), d('References', '', p('heading', 'References', 'reference', '<br>'), { pageBreak: true })]),
                ref('Source Notes', [d('Source template', 'Duplicate this for each source.', ['Citation', 'Main argument', 'Method', 'Strengths and weaknesses', 'Useful quotations', 'Links to other sources'].map(t => p('subheading', t, 'body', '<br>')).join('')), d('Search log')])]
        },

        /* ---------- Scripts ---------- */
        Object.assign({
            group: 'Scriptwriting', name: 'Screenplay', icon: 'clapperboard', hint: 'Industry layout, Tab changes element', items: [
                f('Script', [d('Scene 1', 'Open on an image.', p('action', 'FADE IN:', 'scene', 'INT. DINER - NIGHT', 'action', 'Rain on the windows. MARA (40s, still in her work coat) sits alone with two coffees.', 'character', 'Mara', 'paren', '(to the empty seat)', 'dialogue', 'You’re late.')), d('Scene 2'), d('Scene 3')]),
                ref('Development', [about('The style menu holds the script elements. Press Tab or Shift+Tab to change the current line, and Enter to move on to the element that usually follows.', 'Compile to PDF for standard margins and 12-point Courier, where one page is about a minute of screen time.', 'Each scene is its own document, so you can rearrange them on the corkboard.'), d('Logline'), d('Beat outline'), d('Characters')])]
        }, script('screenplay')),
        Object.assign({
            group: 'Scriptwriting', name: 'TV Pilot', icon: 'tv', hint: 'Teaser, acts and tag', items: [
                f('Pilot', [d('Teaser', 'Hook them before the titles.', p('shot', 'Teaser', 'scene', 'EXT. PLACE - DAY', 'action', 'What do we see first?')), ...['One', 'Two', 'Three', 'Four'].map(n => d(`Act ${n}`, 'End on a question.', p('shot', `Act ${n}`, 'scene', 'INT. PLACE - DAY', 'action', '<br>'), { pageBreak: true })), d('Tag', 'One last laugh or chill.', '', { pageBreak: true })]),
                ref('Series Bible', [d('Logline and tone'), d('Characters'), d('Season arc'), d('Episode ideas')])]
        }, script('screenplay')),
        Object.assign({
            group: 'Scriptwriting', name: 'Stage Play (US)', icon: 'theater', hint: 'Centered names, indented directions', items: [
                f('Play', [
                    d('Characters and setting', '', p('act', 'Characters', 'dialogue', 'ANNA, thirties, a locksmith.', 'dialogue', 'BEN, sixties, her father.', 'act', 'Setting', 'dialogue', 'A workshop. The present.')),
                    d('Act One, Scene 1', '', p('act', 'Act One', 'act', 'Scene 1', 'setting', 'A locksmith’s workshop. Hundreds of keys hang from the ceiling.', 'character', 'Anna', 'dialogue', 'You kept every one of them.', 'direction', '(BEN reaches up and sets them swinging.)', 'character', 'Ben', 'dialogue', 'Somebody might come back.'), { pageBreak: true }),
                    d('Act Two, Scene 1', '', p('act', 'Act Two', 'act', 'Scene 1', 'setting', '<br>'), { pageBreak: true })]),
                ref('Development', [about('Follows the common American play layout: character names toward the center, dialogue across the page, stage directions indented to the right.', 'Tab changes the current line’s element; Enter moves on to the next one.'), d('Synopsis'), d('Character notes'), d('Props and sound')])]
        }, script('stageUS')),
        Object.assign({
            group: 'Scriptwriting', name: 'Stage Play (UK)', icon: 'drama', hint: 'Names at the left margin', items: [
                f('Play', [
                    d('Characters and setting', '', p('act', 'Characters', 'setting', 'ANNA, thirties, a locksmith.', 'setting', 'BEN, sixties, her father.', 'act', 'Setting', 'setting', 'A workshop. The present.')),
                    d('Act One, Scene One', '', p('act', 'Act One', 'act', 'Scene One', 'setting', 'A locksmith’s workshop. Hundreds of keys hang from the ceiling.', 'character', 'Anna', 'dialogue', 'You kept every one of them.', 'direction', 'BEN reaches up and sets them swinging.', 'character', 'Ben', 'dialogue', 'Somebody might come back.'), { pageBreak: true }),
                    d('Act Two, Scene One', '', p('act', 'Act Two', 'act', 'Scene One', 'setting', '<br>'), { pageBreak: true })]),
                ref('Development', [about('Follows the usual British layout: names at the left margin, speech indented, directions in italics.', 'Tab changes the current line’s element; Enter moves on to the next one.'), d('Synopsis'), d('Character notes'), d('Props and sound')])]
        }, script('stageUK')),
        Object.assign({
            group: 'Scriptwriting', name: 'BBC Radio Scene Style', icon: 'radio', hint: 'Audio drama with sound cues', items: [
                f('Script', [d('Scene 1', '', p('scene', 'Scene 1. Ext. Harbour. Night', 'sound', 'Waves. A bell buoy, far off.', 'character', 'Mara', 'speech', '(CLOSE) Count the lamps with me.', 'character', 'Tomas', 'speech', '(OFF) There’s only one.')), d('Scene 2', '', p('scene', 'Scene 2. Int. Kitchen. Morning', 'sound', '<br>'))]),
                ref('Development', [about('Modeled on the BBC’s scene style for radio drama. Everything the listener needs has to be heard, so give each scene its own sound.'), d('Synopsis'), d('Cast', 'Few voices, each easy to tell apart.'), d('Sound world')])]
        }, script('radio')),
        Object.assign({
            group: 'Scriptwriting', name: 'BBC Taped Drama', icon: 'video', hint: 'Studio drama, right-hand column', items: [
                f('Script', [d('Scene 1', '', p('scene', '1. Int. Kitchen. Day 1. 09.00', 'action', '(Mara at the table. Tomas enters with the post.)', 'character', 'Mara', 'dialogue', 'Anything?', 'character', 'Tomas', 'dialogue', 'Only bills.')), d('Scene 2', '', p('scene', '2. Ext. Street. Day 1. 09.10', 'action', '<br>'), { pageBreak: true })]),
                ref('Development', [about('Modeled on the BBC’s layout for multi-camera taped drama. The script runs down the right of the page, leaving the left free for camera directions.', 'Number the scenes, and put the story day and time in each heading.'), d('Synopsis'), d('Characters'), d('Sets and story days')])]
        }, script('taped')),
        Object.assign({
            group: 'Scriptwriting', name: 'Comic Script', icon: 'panels-top-left', hint: 'Pages, panels, captions, effects', items: [
                f('Issue 1', [1, 2, 3, 4].map(n => d(`Page ${n}`, n === 1 ? 'Splash page?' : '', p('page', `Page ${n}`, 'panel', 'Panel 1', 'description', n === 1 ? 'Wide shot. A lighthouse on a black sea. Its lamp is out.' : '<br>', ...(n === 1 ? ['caption', 'CAPTION: The night the island went dark.', 'panel', 'Panel 2', 'description', 'Close on MARA, holding a match.', 'character', 'Mara', 'dialogue', 'Not again.', 'sfx', 'SFX: FSSSHT'] : [])), { pageBreak: n > 1 }))),
                ref('Development', [about('There is no single standard for comic scripts. This one puts each page in its own document so page turns are easy to plan.', 'Describe one moment per panel, and keep to about 25 words in a balloon.'), d('Story summary'), d('Character designs'), d('Notes for the artist')])]
        }, script('comic')),
        Object.assign({
            group: 'Scriptwriting', name: 'Documentary Script', icon: 'film', hint: 'Visuals, narration, interviews', items: [
                f('Script', [d('Cold open', '', p('scene', 'Cold open', 'visual', 'Aerial: salt flats at dawn. A single truck.', 'sound', 'Wind. Low strings.', 'narrator', 'Narrator (V.O.)', 'narration', 'For three hundred years, this was the richest land on the coast.', 'super', 'Title: The Salt Road')), d('Sequence 1', '', p('scene', 'Sequence 1', 'visual', '<br>')), d('Sequence 2', '', p('scene', 'Sequence 2', 'visual', '<br>')), d('Closing', '', p('scene', 'Closing', 'visual', '<br>'))]),
                ref('Production', [d('Treatment'), d('Interview questions'), d('Contributors and releases'), d('Shot list'), d('Archive and music rights')])]
        }, script('documentary')),
        Object.assign({
            group: 'Scriptwriting', name: 'Podcast Episode', icon: 'mic', hint: 'Intro, segments, ads, outro', items: [
                f('Episode', [
                    d('Intro', '', p('sound', 'Theme music, then under', 'speaker', 'Host', 'speech', 'Welcome to the show. Today: one sentence that makes them stay.')),
                    d('Segment 1', '', p('segment', 'Segment 1', 'speaker', 'Host', 'speech', '<br>')), d('Sponsor break', '', p('segment', 'Sponsor', 'speaker', 'Host', 'speech', '<br>')), d('Interview', '', p('segment', 'Interview', 'speaker', 'Host', 'speech', '<br>', 'speaker', 'Guest', 'speech', '<br>')),
                    d('Outro', '', p('speaker', 'Host', 'speech', 'Thanks for listening. Tell them the one thing to do next.', 'sound', 'Theme music out'))]),
                ref('Production', [d('Guest research'), d('Questions'), d('Show notes'), d('Episode ideas')])]
        }, script('av')),
        Object.assign({
            group: 'Scriptwriting', name: 'Video or YouTube Script', icon: 'square-play', hint: 'Hook, points, call to action', items: [
                f('Video', [
                    d('Hook', 'The first ten seconds.', p('segment', 'Hook', 'visual', 'What is on screen?', 'speaker', 'Host', 'speech', 'Say what they will get, and why it’s worth staying.')),
                    ...['Setup', 'Point 1', 'Point 2', 'Point 3', 'Call to action'].map(t => d(t, '', p('segment', t, 'visual', '<br>', 'speaker', 'Host', 'speech', '<br>')))]),
                ref('Production', [d('Title and thumbnail ideas'), d('Description and tags'), d('Shot list'), d('Video ideas')])]
        }, script('av')),

        /* ---------- Poetry, lyrics and speaking ---------- */
        {
            group: 'Poetry and speaking', name: 'Poem', icon: 'feather', hint: 'One poem and its drafts', format: 'verse', compile: PAGE, items: [
                f('Poem', [d('Poem', '', p('title', 'Untitled', 'line', '<br>', 'line', '<br>'))]),
                ref('Workshop', [d('Images and phrases'), d('Form and meter'), d('Cut lines', 'Nothing is wasted.'), about('Enter starts a new line; press it twice for a new stanza. Take a snapshot (Ctrl+5) before each new draft.')])]
        },
        {
            group: 'Poetry and speaking', name: 'Poetry Collection', icon: 'book-heart', hint: 'Sections of poems, each on its page', format: 'verse', compile: PAGE, items: [
                ...[1, 2, 3].map(s => f(`Section ${s}`, [1, 2].map(n => d(`Poem ${(s - 1) * 2 + n}`, '', p('title', `Poem ${(s - 1) * 2 + n}`, 'line', '<br>', 'line', '<br>'), { pageBreak: true })))),
                ref('Notes', [d('Running order', 'First and last poems matter most.'), d('Published elsewhere'), d('Fragments')])]
        },
        {
            group: 'Poetry and speaking', name: 'Song Lyrics', icon: 'music', hint: 'Verse, chorus, bridge', format: 'verse', compile: PAGE, items: [
                f('Song', [d('Lyrics', '', p('title', 'Song Title', 'section', 'Verse 1', 'line', '<br>', 'section', 'Chorus', 'line', '<br>', 'section', 'Verse 2', 'line', '<br>', 'section', 'Bridge', 'line', '<br>', 'section', 'Chorus', 'line', '<br>'))]),
                ref('Notebook', [d('Hook ideas'), d('Rhymes'), d('Chords and melody notes'), d('Other songs')])]
        },
        {
            group: 'Poetry and speaking', name: 'Persuasive Lecture', icon: 'presentation', hint: 'Win over an audience, step by step', compile: Object.assign({}, BOOK, { template: 'modern' }), items: [
                f('Lecture', [
                    d('Opening', 'Earn their attention, then their trust.', '', { target: 200 }), d('The problem', 'Why should this audience care?', '', { target: 400 }), d('The claim', 'The one sentence they should repeat afterward.', '', { target: 150 }),
                    d('First argument', 'Your second strongest.', '', { target: 500 }), d('Second argument', 'A story or an example.', '', { target: 500 }), d('Third argument', 'Your strongest.', '', { target: 500 }),
                    d('Objections', 'Say them fairly, then answer them.', '', { target: 400 }), d('Closing', 'What should they do tomorrow?', '', { target: 200 })]),
                ref('Preparation', [d('Audience', 'What do they already believe?'), d('Evidence and sources'), d('Slides and handouts'), d('Likely questions'), d('Timing', 'About 130 words a minute.')])]
        },
        {
            group: 'Poetry and speaking', name: 'Speech or Toast', icon: 'megaphone', hint: 'Five minutes, one message', compile: Object.assign({}, BOOK, { includeDocTitles: false }), items: [
                f('Speech', [d('Opening', 'Who are you to them?', '', { target: 100 }), d('Story', 'One moment, told well.', '', { target: 300 }), d('Message', 'What it says about them, or about us.', '', { target: 150 }), d('Closing', 'Raise the glass.', '', { target: 100 })]),
                ref('Notes', [d('Memories and anecdotes'), d('Names to mention')])]
        },

        /* ---------- Everyday ---------- */
        {
            group: 'Work and everyday', name: 'Recipe Collection', icon: 'chef-hat', hint: 'A cookbook, course by course', compile: PARTS, items: [
                ...['Starters', 'Main Dishes', 'Sides', 'Desserts'].map((c, i) => f(c, [d(i ? 'New recipe' : 'Recipe name', 'Serves, time, and why you love it.', text('<b>Serves:</b> 4', '<b>Time:</b> 45 minutes') + h('Ingredients') + list('First ingredient', 'Second ingredient') + h('Method') + '<ol><li>First step.</li><li>Second step.</li></ol>' + h('Notes') + text('Swaps, storage, what to serve with it.'))])),
                ref('Kitchen Notes', [d('Recipes to test'), d('Conversions'), d('Menus')])]
        },
        {
            group: 'Work and everyday', name: 'Blog', icon: 'rss', hint: 'Drafts, ideas, published posts', compile: { format: 'html', template: 'zen', includeFolderNames: false }, items: [
                f('Drafts', [d('First post', 'Who is it for, and what will they leave with?', h('Headline options') + '<p><br></p>' + h('Post') + '<p><br></p>', { target: 800 })]),
                ref('Ideas', [d('Post ideas'), d('Keywords'), d('Calendar')]), ref('Published', [d('Archive', 'Move finished posts here.')])]
        },
        {
            group: 'Work and everyday', name: 'Newsletter', icon: 'mail', hint: 'Issue by issue', compile: { format: 'html', template: 'zen', includeFolderNames: false }, items: [
                f('Issue 1', [d('Subject line and preview', 'Write ten, keep one.'), d('Opening note'), d('Main story', '', '', { target: 500 }), d('Links and recommendations'), d('Sign-off')]), ref('Planning', [d('Issue ideas'), d('Schedule')])]
        },
        {
            group: 'Work and everyday', name: 'Journal', icon: 'notebook-pen', hint: 'A page a day, month by month', compile: PARTS, items: [
                ...['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].map(m => f(m, [d(`${m} 1`)])),
                ref('Prompts', [d('Prompts', '', list('What surprised me today?', 'What am I avoiding?', 'What do I want to remember?', 'What would I tell a friend in my place?'))])]
        },
        {
            group: 'Work and everyday', name: 'Business Plan', icon: 'chart-line', hint: 'Summary, market, finances', compile: Object.assign({}, BOOK, { format: 'docx', template: 'modern' }), items: [
                f('Plan', [d('Executive summary', 'Write it last. One page.'), d('Company'), d('Problem and solution'), d('Market'), d('Competition'), d('Product or service'), d('Marketing and sales'), d('Operations and team'), d('Financial plan'), d('Funding request')]), ref('Research', [d('Assumptions'), d('Customer interviews'), d('Numbers')])]
        },
        {
            group: 'Work and everyday', name: 'Report', icon: 'file-chart-column', hint: 'Summary, findings, recommendations', compile: Object.assign({}, BOOK, { format: 'docx', template: 'modern' }), items: [
                f('Report', [d('Executive summary'), d('Background'), d('Method'), d('Findings'), d('Recommendations'), d('Next steps')]), ref('Working Notes', [d('Data'), d('Interviews'), d('Reviewer comments')])]
        },
        {
            group: 'Work and everyday', name: 'Tabletop Campaign', icon: 'dices', hint: 'Sessions, characters, factions', compile: PARTS, items: [
                f('Adventure', [d('Hook', 'Why would they go?'), d('Session 1', '', h('Opening scene') + '<p><br></p>' + h('Encounters') + '<p><br></p>' + h('Secrets and clues') + '<p><br></p>' + h('Rewards') + '<p><br></p>'), d('Session 2')]),
                ref('World', [d('Factions', 'What does each want this month?'), place('Home base'), d('Non-player characters'), d('Monsters and items')]), ref('Table', [d('Player characters'), d('Session recaps'), d('House rules')])]
        }
    ];

    window.FS.templates = {
        LIST,

        // Turns a template into project contents with fresh ids.
        build: function (t, now = Date.now()) {
            const folders = [], documents = [], compile_exclusions = [];
            let n = 0;
            const formatted = !!t.format;
            const walk = (items, parentId, extra) => items.forEach(item => {
                const out = extra || !!item.extra;
                if (item.items) {
                    const id = `folder_${now}_${n++}`;
                    // Working material starts closed, so the binder opens on the writing.
                    folders.push({ id, parentId, name: item.name, isOpen: !out });
                    if (out) compile_exclusions.push(id);
                    walk(item.items, id, out);
                    return;
                }
                const id = `doc_${now}_${n++}`;
                // Planning pages are plain notes, not lines of a script.
                const html = formatted && out ? item.html.replace(/<p>/g, `<p data-el="${this.NOTE[t.format] || window.FS.formats.DEFS[t.format].base}">`) : item.html;
                documents.push({
                    id, folderId: parentId, title: item.title, synopsis: item.synopsis, content: html,
                    words: window.FS.utils.countWords(html), target: item.target || 0, pageBreak: !!item.pageBreak, modifiedAt: now
                });
                if (out) compile_exclusions.push(id);
            });
            walk(t.items, null, false);
            const workspace = { template: t.name };
            if (t.format) workspace.format = t.format;
            if (t.compile) workspace.compile = Object.assign({}, t.compile);
            return { workspace, folders, documents, compile_exclusions };
        },

        NOTE: { apa: 'flush', mla: 'flush', chicago: 'flush', verse: 'line', screenplay: 'action', taped: 'dialogue' },

        // Resolves to { template, name }, or null when cancelled.
        pick: async function () {
            const { ui, utils } = window.FS;
            const body = document.createElement('div');
            body.className = 'template-browser';
            const groups = [...new Set(LIST.map(t => t.group))];
            body.innerHTML = `
                <div class="template-side">
                    <input type="search" class="field" placeholder="Search templates" aria-label="Search templates">
                    <div role="group" aria-label="Categories">
                        ${['All', ...groups.slice(1)].map((g, i) => `<button type="button" data-group="${i ? utils.escapeHtml(g) : ''}" aria-pressed="${!i}">${utils.escapeHtml(g)}</button>`).join('')}
                    </div>
                </div>
                <fieldset class="template-picker"><legend class="sr-only">Template</legend>
                    ${LIST.map((t, i) => `<label data-group="${utils.escapeHtml(t.group)}"><input type="radio" name="template" value="${i}" ${i ? '' : 'checked'}>
                    <i data-lucide="${t.icon}"></i><span><strong>${utils.escapeHtml(t.name)}</strong><small>${utils.escapeHtml(t.hint)}</small></span></label>`).join('')}
                    <p class="muted" hidden>No template matches. Try “Blank”.</p>
                </fieldset>`;
            const search = body.querySelector('input[type=search]');
            const buttons = [...body.querySelectorAll('[data-group][aria-pressed]')];
            const labels = [...body.querySelectorAll('label')];
            let group = '';
            const show = () => {
                const words = search.value.toLowerCase().split(/\s+/).filter(Boolean);
                let any = false;
                labels.forEach((l, i) => {
                    const t = LIST[i];
                    const hay = `${t.name} ${t.hint} ${t.group}`.toLowerCase();
                    const on = words.length ? words.every(w => hay.includes(w)) : !group || t.group === group || i === 0;
                    l.hidden = !on;
                    any = any || on;
                });
                body.querySelector('.template-picker .muted').hidden = any;
                // Never create from a choice that isn't on screen.
                const checked = labels.find(l => l.querySelector('input').checked);
                if (any && checked.hidden) labels.find(l => !l.hidden).querySelector('input').checked = true;
                buttons.forEach(b => b.setAttribute('aria-pressed', String(!words.length && b.dataset.group === group)));
            };
            buttons.forEach(b => b.addEventListener('click', () => {
                group = b.dataset.group;
                search.value = '';
                show();
                body.querySelector('.template-picker').scrollTop = 0;
            }));
            search.addEventListener('input', show);
            search.addEventListener('keydown', (e) => { if (e.key === 'Enter') e.preventDefault(); });

            const name = await ui.dialog({
                title: 'New project', input: { placeholder: 'Project title' }, body, confirmLabel: 'Create project', size: 'templates'
            });
            return name ? { name, template: LIST[body.querySelector('input[name=template]:checked').value] } : null;
        }
    };
})();
