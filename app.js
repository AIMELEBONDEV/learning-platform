// Application State
const APP = {
    currentCourse: null,
    currentWeek: null,
    courses: [],
    courseData: null,
    progress: {},
    theme: 'light'
};

// Initialize Application
document.addEventListener('DOMContentLoaded', async () => {
    loadTheme();
    loadProgress();
    await loadCourses();
    setupEventListeners();
    displayCourses();
});

// Theme Management
function loadTheme() {
    const savedTheme = localStorage.getItem('theme') || 'light';
    APP.theme = savedTheme;
    document.body.className = `${savedTheme}-mode`;
}

function toggleTheme() {
    APP.theme = APP.theme === 'light' ? 'dark' : 'light';
    document.body.className = `${APP.theme}-mode`;
    localStorage.setItem('theme', APP.theme);
}

// Progress Management
function loadProgress() {
    const saved = localStorage.getItem('learningProgress');
    if (saved) {
        APP.progress = JSON.parse(saved);
    }
}

function saveProgress() {
    localStorage.setItem('learningProgress', JSON.stringify(APP.progress));
}

function getCourseProgress(courseId) {
    if (!APP.progress[courseId]) {
        APP.progress[courseId] = {};
    }
    return APP.progress[courseId];
}

// Load Courses Configuration
async function loadCourses() {
    try {
        const response = await fetch('courses.json');
        const data = await response.json();
        APP.courses = data.courses;
    } catch (error) {
        console.error('Error loading courses:', error);
    }
}

// Display Courses Grid
function displayCourses() {
    const grid = document.getElementById('coursesGrid');
    grid.innerHTML = '';

    APP.courses.forEach(course => {
        const card = document.createElement('div');
        card.className = `course-card ${course.status !== 'active' ? 'disabled' : ''}`;
        
        const statusClass = course.status === 'active' ? 'active' : 'coming-soon';
        const statusText = course.status === 'active' ? 'Disponible' : 'Bientôt disponible';
        
        card.innerHTML = `
            <span class="course-status ${statusClass}">${statusText}</span>
            <h3>${course.title}</h3>
            <p>${course.description}</p>
            <div class="course-meta">
                <div class="meta-item">
                    <svg class="meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <circle cx="12" cy="12" r="10"></circle>
                        <polyline points="12 6 12 12 16 14"></polyline>
                    </svg>
                    <span>${course.duration}</span>
                </div>
                <div class="meta-item">
                    <svg class="meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                        <circle cx="12" cy="7" r="4"></circle>
                    </svg>
                    <span>${course.level}</span>
                </div>
            </div>
        `;

        if (course.status === 'active') {
            card.addEventListener('click', () => openCourse(course));
        }

        grid.appendChild(card);
    });
}

// Open Course
async function openCourse(course) {
    APP.currentCourse = course;
    
    try {
        const response = await fetch(course.contentFile);
        APP.courseData = await response.json();
        
        showView('courseView');
        setupCourseSidebar();
        
        // Display first week by default
        const firstWeek = Object.keys(APP.courseData)[0];
        displayWeek(firstWeek);
        
    } catch (error) {
        console.error('Error loading course content:', error);
        alert('Impossible de charger le contenu du cours.');
    }
}

// Setup Course Sidebar
function setupCourseSidebar() {
    const title = document.getElementById('sidebarCourseTitle');
    title.textContent = APP.currentCourse.title;
    
    const sidebarContent = document.getElementById('sidebarContent');
    sidebarContent.innerHTML = '';
    
    Object.keys(APP.courseData).forEach(weekNumber => {
        const weekData = APP.courseData[weekNumber];
        const weekDiv = document.createElement('div');
        weekDiv.className = 'week-section';
        
        const progress = calculateWeekProgress(weekNumber);
        
        weekDiv.innerHTML = `
            <div class="week-header" data-week="${weekNumber}">
                <div class="week-info">
                    <h4>Semaine ${weekNumber}</h4>
                    <p>${weekData.title}</p>
                </div>
                <div class="week-progress">${progress}%</div>
            </div>
        `;
        
        weekDiv.querySelector('.week-header').addEventListener('click', () => {
            displayWeek(weekNumber);
        });
        
        sidebarContent.appendChild(weekDiv);
    });
}

// Calculate Week Progress
function calculateWeekProgress(weekNumber) {
    const courseProgress = getCourseProgress(APP.currentCourse.id);
    const weekData = APP.courseData[weekNumber];
    
    if (!weekData || !weekData.cells) return 0;
    
    const totalSections = weekData.cells.length;
    let completedSections = 0;
    
    for (let i = 0; i < totalSections; i++) {
        const sectionId = `${APP.currentCourse.id}_week${weekNumber}_section${i}`;
        if (courseProgress[sectionId]) {
            completedSections++;
        }
    }
    
    return totalSections > 0 ? Math.round((completedSections / totalSections) * 100) : 0;
}

// Calculate Overall Course Progress
function calculateCourseProgress() {
    const courseProgress = getCourseProgress(APP.currentCourse.id);
    let totalSections = 0;
    let completedSections = 0;
    
    Object.keys(APP.courseData).forEach(weekNumber => {
        const weekData = APP.courseData[weekNumber];
        if (weekData && weekData.cells) {
            totalSections += weekData.cells.length;
            
            for (let i = 0; i < weekData.cells.length; i++) {
                const sectionId = `${APP.currentCourse.id}_week${weekNumber}_section${i}`;
                if (courseProgress[sectionId]) {
                    completedSections++;
                }
            }
        }
    });
    
    return totalSections > 0 ? Math.round((completedSections / totalSections) * 100) : 0;
}

// Display Week Content
function displayWeek(weekNumber) {
    APP.currentWeek = weekNumber;
    const weekData = APP.courseData[weekNumber];
    
    // Update active week in sidebar
    document.querySelectorAll('.week-header').forEach(header => {
        header.classList.remove('active');
    });
    document.querySelector(`[data-week="${weekNumber}"]`).classList.add('active');
    
    // Update content header
    document.getElementById('contentTitle').textContent = weekData.title;
    document.getElementById('contentSubtitle').textContent = `${weekData.cells.length} sections`;
    
    // Render content
    renderWeekContent(weekNumber, weekData);
    
    // Update progress
    updateProgressDisplay();
}

// Render Week Content
function renderWeekContent(weekNumber, weekData) {
    const container = document.getElementById('lessonContent');
    container.innerHTML = '';
    
    weekData.cells.forEach((cell, index) => {
        const sectionId = `${APP.currentCourse.id}_week${weekNumber}_section${index}`;
        const courseProgress = getCourseProgress(APP.currentCourse.id);
        const isCompleted = courseProgress[sectionId] || false;
        
        const section = document.createElement('div');
        section.className = `section-item ${isCompleted ? 'completed' : ''}`;
        section.dataset.sectionId = sectionId;
        
        const header = document.createElement('div');
        header.className = 'section-header';
        
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.className = 'section-checkbox';
        checkbox.checked = isCompleted;
        checkbox.addEventListener('change', (e) => toggleSection(sectionId, e.target.checked));
        
        const label = document.createElement('label');
        label.className = 'section-label';
        label.textContent = `Section ${index + 1}`;
        label.addEventListener('click', () => checkbox.click());
        
        header.appendChild(checkbox);
        header.appendChild(label);
        section.appendChild(header);
        
        const content = document.createElement('div');
        content.className = 'section-content';
        
        if (cell.cell_type === 'markdown') {
            content.appendChild(renderMarkdown(cell));
        } else if (cell.cell_type === 'code') {
            content.appendChild(renderCode(cell));
        }
        
        section.appendChild(content);
        container.appendChild(section);
    });
}

// Render Markdown Cell
function renderMarkdown(cell) {
    const div = document.createElement('div');
    div.className = 'markdown-content';
    
    const source = Array.isArray(cell.source) ? cell.source.join('') : cell.source;
    const cleanedSource = source
        .replace(/<a id='[^']*'><\/a>/g, '')
        .replace(/\[([^\]]+)\]\(#[^\)]+\)/g, '$1');
    
    div.innerHTML = marked.parse(cleanedSource);
    
    return div;
}

// Render Code Cell
function renderCode(cell) {
    const container = document.createElement('div');
    container.className = 'code-block';
    
    const header = document.createElement('div');
    header.className = 'code-header';
    
    const language = document.createElement('span');
    language.className = 'code-language';
    language.textContent = 'Python';
    
    const badge = document.createElement('span');
    badge.className = 'code-badge';
    badge.textContent = 'Lecture seule';
    
    header.appendChild(language);
    header.appendChild(badge);
    container.appendChild(header);
    
    const codeContent = document.createElement('div');
    codeContent.className = 'code-content';
    
    const pre = document.createElement('pre');
    const code = document.createElement('code');
    code.className = 'language-python';
    
    const source = Array.isArray(cell.source) ? cell.source.join('') : cell.source;
    code.textContent = source;
    
    pre.appendChild(code);
    codeContent.appendChild(pre);
    container.appendChild(codeContent);
    
    // Add outputs if available
    if (cell.outputs && cell.outputs.length > 0) {
        cell.outputs.forEach(output => {
            const outputDiv = renderOutput(output);
            if (outputDiv) {
                container.appendChild(outputDiv);
            }
        });
    }
    
    // Highlight code
    setTimeout(() => {
        hljs.highlightElement(code);
    }, 0);
    
    return container;
}

// Render Output
function renderOutput(output) {
    const div = document.createElement('div');
    div.className = 'output-block';
    
    const label = document.createElement('div');
    label.className = 'output-label';
    label.textContent = 'Sortie';
    div.appendChild(label);
    
    if (output.output_type === 'stream') {
        const text = Array.isArray(output.text) ? output.text.join('') : output.text;
        const pre = document.createElement('pre');
        pre.textContent = text;
        div.appendChild(pre);
    } else if (output.output_type === 'execute_result' || output.output_type === 'display_data') {
        if (output.data && output.data['text/plain']) {
            const text = Array.isArray(output.data['text/plain']) 
                ? output.data['text/plain'].join('') 
                : output.data['text/plain'];
            const pre = document.createElement('pre');
            pre.textContent = text;
            div.appendChild(pre);
        }
    } else if (output.output_type === 'error') {
        const errorText = output.traceback ? output.traceback.join('\n') : 
                         `${output.ename}: ${output.evalue}`;
        const pre = document.createElement('pre');
        pre.style.color = '#ef4444';
        pre.textContent = errorText;
        div.appendChild(pre);
    }
    
    return div;
}

// Toggle Section
function toggleSection(sectionId, isCompleted) {
    const courseProgress = getCourseProgress(APP.currentCourse.id);
    courseProgress[sectionId] = isCompleted;
    saveProgress();
    
    const section = document.querySelector(`[data-section-id="${sectionId}"]`);
    if (section) {
        if (isCompleted) {
            section.classList.add('completed');
        } else {
            section.classList.remove('completed');
        }
    }
    
    updateProgressDisplay();
}

// Update Progress Display
function updateProgressDisplay() {
    const progress = calculateCourseProgress();
    
    document.getElementById('courseProgress').style.width = `${progress}%`;
    document.getElementById('progressText').textContent = `${progress}%`;
    
    // Update week progress in sidebar
    Object.keys(APP.courseData).forEach(weekNumber => {
        const weekProgress = calculateWeekProgress(weekNumber);
        const weekElement = document.querySelector(`[data-week="${weekNumber}"] .week-progress`);
        if (weekElement) {
            weekElement.textContent = `${weekProgress}%`;
        }
    });
}

// Reset Course Progress
function resetCourseProgress() {
    if (confirm('Êtes-vous sûr de vouloir réinitialiser votre progression pour ce cours ?')) {
        APP.progress[APP.currentCourse.id] = {};
        saveProgress();
        
        document.querySelectorAll('.section-checkbox').forEach(checkbox => {
            checkbox.checked = false;
        });
        
        document.querySelectorAll('.section-item').forEach(section => {
            section.classList.remove('completed');
        });
        
        updateProgressDisplay();
    }
}

// View Management
function showView(viewId) {
    document.querySelectorAll('.view').forEach(view => {
        view.classList.remove('active');
    });
    document.getElementById(viewId).classList.add('active');
}

function goHome() {
    showView('homeView');
    APP.currentCourse = null;
    APP.currentWeek = null;
    APP.courseData = null;
}

// Event Listeners
function setupEventListeners() {
    document.getElementById('themeToggle').addEventListener('click', toggleTheme);
    document.getElementById('backBtn').addEventListener('click', goHome);
    document.getElementById('resetCourseBtn').addEventListener('click', resetCourseProgress);
}

// Marked.js Configuration
marked.setOptions({
    breaks: true,
    gfm: true
});
