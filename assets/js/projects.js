import { categories, localTranslations, projectsData } from "content-data"
import { APP_EVENTS } from "./events.js";
import { 
  select,
  CategoryRenderer, 
  ProjectListRenderer, 
  ProjectRenderer, 
  ProjectCaseRenderer
} from "./render.js";

// TODO: make sure that the history state of case is covered, maybe add the project in the case when browsing
/*--------------------------------------------------------------------------- 
  + Static Rendered Elements
---------------------------------------------------------------------------*/
const sortedProjects = [...projectsData].sort((a, b) => b.date.localeCompare(a.date))
new ProjectListRenderer(sortedProjects, select('.idx'))
new ProjectRenderer(sortedProjects, select('.project-list'),
  {
    categories : categories,
  }
)
const searchEmptyState = document.createElement('p');
searchEmptyState.className = 'project-search-empty';
searchEmptyState.setAttribute('aria-live', 'polite');
const searchEmptyMessage = document.createElement('span');
searchEmptyMessage.textContent = localTranslations.projects.static['projects.search.empty'];
const resetSearchButton = document.createElement('button');
resetSearchButton.className = 'project-search-reset';
resetSearchButton.type = 'button';
resetSearchButton.textContent = localTranslations.projects.static['projects.search.reset'];
searchEmptyState.append(searchEmptyMessage, resetSearchButton);
searchEmptyState.hidden = true;
select('.project-list').append(searchEmptyState);

let isMobileLayout = matchMedia('(max-width: 767px)').matches;
new CategoryRenderer(categories, select('.project-categories'), 
  {
    projects : projectsData,
    isMobileLayout : isMobileLayout,
    max : categories.length
  }
)

/*--------------------------------------------------------------------------- 
  + EVENT implementations
---------------------------------------------------------------------------*/
document.addEventListener(APP_EVENTS.OPEN_SELECTION, ({ detail }) => { openSelection(detail.open)})
document.addEventListener(APP_EVENTS.CLOSE_SELECTION, ({ detail }) => { closeCategoryDialog() })
document.addEventListener(APP_EVENTS.PROJECT_SHOW_CASE, ({ detail }) => { showCase(detail.projId) });
document.addEventListener(APP_EVENTS.SELECT_PROJECT, ({ detail }) => { 
  if(isMobileLayout){
    closeCategoryDialog();
  }
});
document.addEventListener(APP_EVENTS.PROJECT_CATEGORY_SELECT, ({ detail }) => {

  const categoryId = detail.btnKey;
  if (!categoryId) return;

  setCat(categoryId);
  const projects = [...document.querySelectorAll('.project-item:not([hidden])')];
  const currentId = location.hash.slice(1);
  const selectedProject = projects.find(project => project.dataset.id === currentId) || projects[0];
  if (selectedProject) {
    const activeHash = `#${selectedProject.dataset.id}`;
    history.replaceState(null, '', activeHash);
    setActiveIndex(activeHash);
    updateProjectToggle(selectedProject);
  }
  closeCategoryDialog();
  route();
});

/*--------------------------------------------------------------------------- 
  + Page Specific Variables
---------------------------------------------------------------------------*/ 
let selectedCategoryId = 'all';
let projectObserver;
let isProjectIndexNavigationInProgress = false;
let projectIndexNavigationTimer;

/*--------------------------------------------------------------------------- 
  + On first Load of the page / DOMContentLoaded
---------------------------------------------------------------------------*/
document.addEventListener('DOMContentLoaded', () => {
  const searchInput = select('.project-search-input');
  const searchClear = select('.project-search-clear');
  const clearSearch = () => {
    searchInput.value = '';
    searchClear.hidden = true;
    applyFilters();
  };
  searchInput.addEventListener('input', () => {
    searchClear.hidden = !searchInput.value.trim();
    applyFilters();
  });
  searchClear.addEventListener('click', () => {
    clearSearch();
    searchInput.focus();
  });
  resetSearchButton.addEventListener('click', () => {
    clearSearch();
    searchInput.focus();
  });

  window.addEventListener('scroll', () => {
    if (isProjectIndexNavigationInProgress) {
      clearTimeout(projectIndexNavigationTimer);
      projectIndexNavigationTimer = window.setTimeout(endProjectIndexNavigation, 250);
    }
    if (!select('.project-case')?.hidden) updateCaseIndex();
  }, { passive: true });
  window.addEventListener("hashchange", route);
  document.addEventListener('click', event => {
    if (!(event.target instanceof Element)) return;
    const link = event.target.closest('.project-list-item a[href^="#"]:not([href^="#/"])');
    if (!link) return;

    const project = [...document.querySelectorAll('.project-item')]
      .find(item => `#${item.dataset.id}` === link.hash);
    if (!project) return;

    const categories = (project.dataset.cat || '').split(/\s+/);
    if (selectedCategoryId !== 'all' && !categories.includes(selectedCategoryId)) return;

    event.preventDefault();
    if (project.hidden) clearSearch();
    if (location.hash !== link.hash) history.pushState(null, '', link.hash);
    setActiveIndex(link.hash, false);
    updateProjectToggle(project);
    scrollToProject(project, true);
  }, true);
  window.addEventListener('resize', () => {
    const isMobile = matchMedia('(max-width: 767px)').matches
    if(isMobileLayout !== isMobile){
      const projectIndex = select('.project-category-dialog .idx') || select('#projects .idx');
      projectIndex.hidden = false;
      new ProjectListRenderer(sortedProjects, projectIndex);
      new CategoryRenderer(categories, select('.project-categories'), {
        projects : projectsData,
        isMobileLayout : isMobile,
        max : categories.length
      });

      isMobileLayout = isMobile;
      setCat(selectedCategoryId);
      const visibleProjects = [...document.querySelectorAll('.project-item:not([hidden])')];
      const selectedProject = visibleProjects.find(project => project.dataset.id === location.hash.slice(1)) || visibleProjects[0];
      if (selectedProject) {
        updateProjectToggle(selectedProject);
        setActiveIndex(`#${selectedProject.dataset.id}`);
      }
    }

    if (isMobileLayout && select('.project-category-dialog')?.open) closeCategoryDialog();
  });
  setCat('all');
  observeVisibleProjects();
  const visibleProjects = [...document.querySelectorAll('.project-item:not([hidden])')];
  const selectedProject = visibleProjects.find(project => project.dataset.id === location.hash.slice(1)) || visibleProjects[0];
  if (selectedProject) {
    updateProjectToggle(selectedProject);
    setActiveIndex(`#${selectedProject.dataset.id}`);
  }
})
route()

/*--------------------------------------------------------------------------- 
  + Functions
---------------------------------------------------------------------------*/
function openSelection(mode){
  const dialog = select('.project-category-dialog');
  if (!dialog) return;

  select('.project-category-dialog-title').textContent = mode === 'category' ? 'Choose a category' : 'Choose a project';
  select('.project-category-group').hidden = mode !== 'category';
  select('.project-selection-group').hidden = mode !== 'project';
  select('.category-toggle')?.setAttribute('aria-expanded', String(mode === 'category'));
  select('.project-toggle')?.setAttribute('aria-expanded', String(mode === 'project'));

  if (!dialog?.open){
    dialog.showModal()
  }
};

function closeCategoryDialog(){
  const dialog = select('.project-category-dialog');
  select('.category-toggle')?.setAttribute('aria-expanded', 'false');
  select('.project-toggle')?.setAttribute('aria-expanded', 'false');
  if (dialog?.open) 
    dialog.close();
}

function setCat(id){
  selectedCategoryId = id;
  document.querySelectorAll('.filter-button[data-cat]').forEach(button => {
    const selected = button.dataset.cat === id;
    button.classList.toggle('active', selected);
    button.setAttribute('aria-pressed', String(selected));
  });
  updateCatToggle(id)

  applyFilters();
}

function applyFilters(){
  const query = select('.project-search-input').value.trim().toLocaleLowerCase();
  const visibleProjectIds = new Set();

  document.querySelectorAll('.project-item').forEach(project => {
    const categories = (project.dataset.cat || '').split(/\s+/);
    const matchesCategory = selectedCategoryId === 'all' || categories.includes(selectedCategoryId);
    const matchesSearch = !query || project.textContent.toLocaleLowerCase().includes(query);
    project.hidden = !matchesCategory || !matchesSearch;
    if (!project.hidden) visibleProjectIds.add(project.dataset.id);
  });

  document.querySelectorAll('.project-list-item').forEach(item => {
    const projectId = item.querySelector('a')?.hash.slice(1);
    item.hidden = !visibleProjectIds.has(projectId);
  });

  const hasVisibleProjects = visibleProjectIds.size > 0;
  searchEmptyState.hidden = hasVisibleProjects;
  document.querySelectorAll(
    '.project-index-heading, #projects .project-index > .idx, .project-category-dialog .project-selection-group > .idx'
  ).forEach(indexElement => {
    indexElement.hidden = !hasVisibleProjects;
  });
}


function updateCatToggle(id){
  if(!isMobileLayout || !id)
    return

  const categoryButtons = [...document.querySelectorAll('.filter-button[data-cat]')];
  const activeCat = categoryButtons.find(button => button.dataset.cat === id);
  if(activeCat){
    const categoryToggle = select('.category-toggle');
    if(categoryToggle){
      categoryToggle.querySelector('.category-toggle-current').textContent = activeCat.querySelector('.category-label').textContent;
      categoryToggle.style.setProperty('--accent', activeCat.style.getPropertyValue('--accent'));
    }
  }
}

function updateProjectToggle(project){
  if(!isMobileLayout || !project)
    return

  const pToggle = select('.project-toggle');
  if(!pToggle) return;
  const currentLabel = pToggle.querySelector('.project-toggle-current');
  if(!currentLabel) return;
  currentLabel.textContent = project.querySelector('.project-card-title')?.textContent.trim() ?? '';
  pToggle.style.setProperty('--accent', project.style.getPropertyValue('--accent'));
}


function getCategoryAccent(categoryId){
  return categories.find(category => category.id === categoryId)?.customColor;
}

function observeVisibleProjects(){
  if (projectObserver) return;
  projectObserver = new IntersectionObserver(entries => {
    if (isProjectIndexNavigationInProgress) return;

    const activeEntry = entries
      .filter(entry => entry.isIntersecting)
      .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
    if (!activeEntry) return;

    const project = activeEntry.target;
    setActiveIndex(`#${project.dataset.id}`);
    updateProjectToggle(project);
  }, {
    rootMargin: '-18% 0px -62% 0px',
    threshold: 0
  });

  document.querySelectorAll('.project-item').forEach(project => projectObserver.observe(project));
}

function scrollToProject(project, fromIndex = false){
  const headerHeight = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--header-height')) || 0;
  const indexHeight = innerWidth <= 767 ? select('#projects .project-index')?.offsetHeight ?? 0 : 30;
  const indexGap = innerWidth <= 767 ? 12 : 0;
  const targetTop = project.getBoundingClientRect().top + scrollY - headerHeight - indexHeight - indexGap;

  scrollTo({
    top: targetTop,
    behavior: 'smooth'
  });

  if (fromIndex && Math.abs(targetTop - scrollY) > 1) {
    isProjectIndexNavigationInProgress = true;
    clearTimeout(projectIndexNavigationTimer);
    projectIndexNavigationTimer = window.setTimeout(endProjectIndexNavigation, 1500);
  }
}

function endProjectIndexNavigation(){
  isProjectIndexNavigationInProgress = false;
  clearTimeout(projectIndexNavigationTimer);
}

function showCase(id) {
  const currentProject = projectsData.find(project => project.id === id);
  if (!currentProject) return;
  const caseHash = `#/${id}`;
  if (location.hash !== caseHash) history.pushState(null, '', caseHash);
  const projectCategories = currentProject.categories ?? currentProject.category ?? [];
  const primaryCategory = Array.isArray(projectCategories) ? projectCategories[0] : projectCategories;
  const caseAccent = getCategoryAccent(primaryCategory);
  const projectCase = select('.project-case');
  const browseButton = projectCase.querySelector('.browse-btn');
  const previousButton = projectCase.querySelector('.back-btn');
  const nextButton = projectCase.querySelector('.next-btn');
  const paragraphMenu = projectCase.querySelector('.case-paragraph-menu');
  const menuList = paragraphMenu.querySelector('.case-paragraph-menu-list');
  const descriptionComplete = currentProject.descriptionComplete !== false;
  projectCase.querySelector('.current-paragraph').hidden = !descriptionComplete;
  projectCase.querySelector('.case-control').hidden = !descriptionComplete;
  const setParagraphMenuOpen = isOpen => {
    paragraphMenu.hidden = !isOpen;
    browseButton.setAttribute('aria-expanded', String(isOpen));
  };

  if (browseButton.dataset.bound !== 'true') {
    browseButton.addEventListener('click', () => {
      setParagraphMenuOpen(paragraphMenu.hidden);
    });
    document.addEventListener('click', event => {
      if (event.target instanceof Element
        && !paragraphMenu.contains(event.target)
        && !browseButton.contains(event.target)) {
        setParagraphMenuOpen(false);
      }
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !paragraphMenu.hidden) {
        setParagraphMenuOpen(false);
        browseButton.focus();
      }
    });
    paragraphMenu.addEventListener('click', event => {
      if (event.target instanceof Element && event.target.closest('.case-paragraph-menu-list a')) {
        setParagraphMenuOpen(false);
      }
    });
    previousButton.addEventListener('click', () => moveCaseSection(-1));
    nextButton.addEventListener('click', () => moveCaseSection(1));
    browseButton.dataset.bound = 'true';
  }

  browseButton.setAttribute('aria-controls', paragraphMenu.id);
  projectCase.style.setProperty('--accent', caseAccent);

  new ProjectCaseRenderer(currentProject, select('#cmain'));
  const caseParagraphs = [...projectCase.querySelectorAll('.project-case-content .section-text')]
    .filter(paragraph => paragraph.textContent.trim());
  const caseSections = getCaseSections(projectCase);
  caseParagraphs.forEach((paragraph, index) => {
    paragraph.id = `${currentProject.id}-paragraph-${index + 1}`;
  });
  const createSectionLinks = () => caseSections.map(section => {
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.href = `#/${section.id}`;
    const title = document.createElement('span');
    title.className = 'paragraph-option-title';
    title.textContent = getCaseSectionTitle(section);
    link.append(title);
    item.append(link);
    return item;
  });
  menuList.replaceChildren(...createSectionLinks());
  browseButton.disabled = caseSections.length === 0;
  setParagraphMenuOpen(false);

  select('#projects').hidden = true;
  projectCase.hidden = false;
  window.scrollTo(0, 0);
  updateCaseIndex();
}

function getCaseSections(caseView){
  return [...caseView.querySelectorAll('.project-case-content .cs')]
    .filter(section => getCaseSectionTitle(section));
}

function getCaseSectionTitle(section){
  return section.querySelector('.section-title')?.textContent.trim() || '';
}

function scrollToCaseElement(element){
  const bounds = element.getBoundingClientRect();
  const targetTop = bounds.top + scrollY + bounds.height / 2 - innerHeight / 2;

  window.scrollTo({ top: targetTop, behavior: 'smooth' });
}

function moveCaseSection(offset){
  const caseView = select('.project-case');
  const sections = getCaseSections(caseView);
  const currentIndex = sections.findIndex(section =>
    section.id === caseView.dataset.currentSectionId
  );
  const targetSection = sections[currentIndex + offset];
  if (targetSection) scrollToCaseElement(targetSection);
}

function updateCaseIndex(){
  const caseView = select('.project-case');
  if (!caseView || caseView.hidden) return;

  const sectionLinks = caseView.querySelectorAll('.case-paragraph-menu-list a');
  const sections = getCaseSections(caseView);
  const currentParagraph = caseView.querySelector('.current-paragraph');
  const currentTitle = caseView.querySelector('.current-paragraph-title');
  const counter = caseView.querySelector('.case-counter');
  const previousButton = caseView.querySelector('.back-btn');
  const nextButton = caseView.querySelector('.next-btn');
  currentParagraph.hidden = scrollY <= 1;
  if (!sections.length) {
    delete caseView.dataset.currentSectionId;
    currentTitle.textContent = '';
    currentTitle.removeAttribute('title');
    counter.textContent = `00 / ${String(sections.length).padStart(2, '0')}`;
    counter.setAttribute(
      'aria-label',
      localTranslations.projects.static['projects.case.counter']
        .replace('{current}', '00')
        .replace('{total}', String(sections.length))
    );
    previousButton.disabled = true;
    nextButton.disabled = true;
    return;
  }

  const viewportMiddle = innerHeight / 2;
  let activeSection = sections.find(section => {
    const bounds = section.getBoundingClientRect();
    return bounds.top <= viewportMiddle && bounds.bottom >= viewportMiddle;
  });

  if (!activeSection) {
    activeSection = sections.reduce((nearest, section) => {
      const bounds = section.getBoundingClientRect();
      const nearestBounds = nearest.getBoundingClientRect();
      const distance = Math.min(
        Math.abs(bounds.top - viewportMiddle),
        Math.abs(bounds.bottom - viewportMiddle)
      );
      const nearestDistance = Math.min(
        Math.abs(nearestBounds.top - viewportMiddle),
        Math.abs(nearestBounds.bottom - viewportMiddle)
      );
      return distance < nearestDistance ? section : nearest;
    }, sections[0]);
  }

  if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) {
    activeSection = sections[sections.length - 1];
  }

  const activeSectionIndex = sections.indexOf(activeSection);
  caseView.dataset.currentSectionId = activeSection.id;
  const activeSectionHash = `#/${activeSection.id}`;
  currentTitle.textContent = getCaseSectionTitle(activeSection);
  currentTitle.title = currentTitle.textContent;
  counter.textContent = `${String(activeSectionIndex + 1).padStart(2, '0')} / ${String(sections.length).padStart(2, '0')}`;
  counter.setAttribute(
    'aria-label',
    localTranslations.projects.static['projects.case.counter']
      .replace('{current}', String(activeSectionIndex + 1))
      .replace('{total}', String(sections.length))
  );
  previousButton.disabled = activeSectionIndex === 0;
  nextButton.disabled = activeSectionIndex === sections.length - 1;

  sectionLinks.forEach(link => {
    const isActive = link.hash === activeSectionHash;
    link.classList.toggle('is-active', isActive);
    if (isActive) {
      link.setAttribute('aria-current', 'location');
    } else {
      link.removeAttribute('aria-current');
    }
  });
}

// route them correctly
function route(){
  const hash = location.hash;
  let pId = hash.startsWith('#/') && hash.slice(2);
  if(pId){
    if (projectsData.some(project => project.id === pId)) {
      showCase(pId);
      return;
    }

    const caseElement = document.getElementById(pId);
    if (caseElement?.matches('.cs, .section-text')) {
      scrollToCaseElement(caseElement);
      updateCaseIndex();
    }
    return
  }

  document.querySelector('#projects').hidden = false;
  document.querySelector('.project-case').hidden = true;

  setActiveIndex(hash);
  const el = hash.length > 1 && [...document.querySelectorAll('.project-item')].find(p => p.dataset.id == hash.split('#')[1]);
  if( el && !el.hidden){
    updateProjectToggle(el);
    scrollToProject(el);
  } else { 
    scrollTo({ top: 0, behavior: 'smooth' });
  }
}

function setActiveIndex(hash, keepVisible = true){
  document.querySelectorAll('.project-list-item a').forEach(a =>{
    const isActive = a.hash === hash;
    a.classList.toggle('is-active', isActive);
    if (isActive) {
      a.setAttribute('aria-current', 'location');
      if (keepVisible) keepProjectIndexItemVisible(a);
    } else {
      a.removeAttribute('aria-current');
    }
  });
}

function keepProjectIndexItemVisible(link){
  const index = link.closest('.idx');
  if (!index || index.hidden || index.clientHeight === 0) return;

  const indexRect = index.getBoundingClientRect();
  const linkRect = link.getBoundingClientRect();
  const visibleTop = indexRect.top + index.clientTop;
  const visibleBottom = visibleTop + index.clientHeight;
  let nextScrollTop = index.scrollTop;

  if (linkRect.top < visibleTop) {
    nextScrollTop -= visibleTop - linkRect.top;
  } else if (linkRect.bottom > visibleBottom) {
    nextScrollTop += linkRect.bottom - visibleBottom;
  } else {
    return;
  }

  index.scrollTo({ top: nextScrollTop, behavior: 'smooth' });
}

