import { modulesData, proglangs } from "content-data"
import { APP_EVENTS } from "./events.js";

document.addEventListener(APP_EVENTS.MODULE_IDENTITY_SWITCH_PHASE, ({ detail })     => { switchModulePhase(detail.phase); });
document.addEventListener(APP_EVENTS.MODULE_TECHSTACK_SELECT_NODE, ({ detail })     => { selectNode(detail.layerId, detail.skillId); });
document.addEventListener(APP_EVENTS.MODULE_TECHSTACK_SHIFT_LAYER, ({ detail })     => {
  if (detail.layerId) openLayer(detail.layerId);
  else shiftLayer(detail.dir);
});
document.addEventListener(APP_EVENTS.MODULE_TECHSTACK_CLEAR_SELECTION, ({ detail }) => { clearSelection(); });
document.addEventListener(APP_EVENTS.MODULE_HOBBY_CLOSE_MODAL, () => { closeHobbyModal(); });
document.addEventListener(APP_EVENTS.MODULE_HOBBY_OPEN_MODAL, ({ detail }) => { openHobbyModal(detail.hobbyId); });
document.addEventListener(APP_EVENTS.MODULE_HOBBY_SELECT_IMAGE, ({ detail }) => { selectHobbyImage(detail); });
document.addEventListener(APP_EVENTS.MODULE_EDUCATION_SELECT_NODE, ({ detail })     => { selectEducationNode(detail.nodeIdx); });
document.addEventListener(APP_EVENTS.MODULE_GITHUB_FETCH_DATA, ({ detail })         => { fetchGitHubData(detail.forceRefresh); });
document.addEventListener('click', event => {
  if (event.target.matches('.hobby-embedded-modal.active')) closeHobbyModal();
});


let activeLayerId = null;
let activeHobbyTrigger = null;

function getTechSkill(skill) {
  const catalogEntry = proglangs.find(entry => entry.id === skill.id);
  return { ...catalogEntry, ...skill };
}

const LAYERS = getData('techstack').layers.map(layer => ({
  ...layer,
  techskill: layer.techskill.map(getTechSkill)
}));
const LAYER_ORDER = LAYERS.map(layer => layer.id);

window.addEventListener('DOMContentLoaded', () => {
  selectEducationNode(0)
  updateTimelineLine()
  window.addEventListener('resize', updateTimelineLine)
  fetchGitHubData(true)
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (document.querySelector('.hobby-embedded-modal.active')) closeHobbyModal();
    else clearSelection();
  });
});

export function updateTimelineLine() {
  const track = document.querySelector('.module-content-wrapper .timeline-track')
  const panel = track?.parentElement
  const dots = panel?.querySelectorAll('.timeline-dot')
  const line = track?.querySelector('.timeline-line-bg')
  if (!track || !dots?.length || !line) return

  const trackRect = track.getBoundingClientRect()
  const firstDotRect = dots[0].getBoundingClientRect()
  const lastDotRect = dots[dots.length - 1].getBoundingClientRect()
  const firstDotCenter = firstDotRect.left + firstDotRect.width / 2
  const lastDotCenter = lastDotRect.left + lastDotRect.width / 2
  const right = trackRect.right - lastDotCenter
  const top = firstDotRect.top + firstDotRect.height / 2 - trackRect.top - line.offsetHeight / 2

  line.style.left = `${firstDotCenter - trackRect.left}px`
  line.style.right = `${right}px`
  line.style.top = `${top}px`

  const activeDot = panel.querySelector('.timeline-node.active .timeline-dot')
  if (activeDot) {
    const activeDotRect = activeDot.getBoundingClientRect()
    const activeDotCenter = activeDotRect.left + activeDotRect.width / 2
    line.querySelector('.timeline-line-fill').style.width = `${Math.max(0, activeDotCenter - firstDotCenter)}px`
  }
}

function getData(key, content = true){
  return content ? 
            modulesData.find(module => module.id === key)?.content : 
            modulesData.find(module => module.id === key) 
}

export function selectNode(layerId, nodeId) {
  const layer = LAYERS.find(layer => layer.id === layerId);
  const panel = document.querySelector('.techstack-panel');
  if (!layer || !panel) return;
  const node = layer.techskill.find(n => n.id === nodeId);
  if (!node) return;

  const selectedSkill = panel.querySelector('.tech-skill.is-selected');
  if (selectedSkill?.dataset.layerId === layerId && selectedSkill.dataset.skillId === nodeId) {
    clearSelection();
    return;
  }

  activeLayerId = layer.id;
  panel.querySelector('.tech-layers').classList.add('has-open-layer');
  panel.querySelectorAll('.tech-layer').forEach(layerElement => {
    const isActiveLayer = layerElement.dataset.layerId === layer.id;
    layerElement.classList.toggle('is-open', isActiveLayer);
    layerElement.classList.toggle('has-selection', isActiveLayer);
    layerElement.querySelector('.tech-layer-toggle')?.setAttribute('aria-expanded', String(isActiveLayer));
    layerElement.querySelector('.tech-layer-content').inert = !isActiveLayer;
  });
  panel.querySelectorAll('.tech-skill').forEach(skillButton => {
    const isSelected = skillButton.dataset.layerId === layer.id && skillButton.dataset.skillId === node.id;
    skillButton.classList.toggle('is-selected', isSelected);
    skillButton.setAttribute('aria-pressed', String(isSelected));
  });
  panel.querySelectorAll('.tech-selected-detail').forEach(detail => {
    if (detail.id === `tech-detail-${layer.id}`) return;
    detail.replaceChildren();
    detail.setAttribute('aria-hidden', 'true');
    detail.classList.remove('is-updating');
  });
  renderTechDetail(layer, node);
}

function openLayer(layerId) {
  if (!LAYERS.some(layer => layer.id === layerId)) return;
  const panel = document.querySelector('.techstack-panel');
  if (!panel) return;

  const nextLayerId = activeLayerId === layerId ? null : layerId;
  activeLayerId = nextLayerId;
  clearSelection();
  panel.querySelector('.tech-layers').classList.toggle('has-open-layer', Boolean(nextLayerId));
  panel.querySelectorAll('.tech-layer').forEach(layer => {
    const isOpen = layer.dataset.layerId === nextLayerId;
    layer.classList.toggle('is-open', isOpen);
    layer.querySelector('.tech-layer-toggle')?.setAttribute('aria-expanded', String(isOpen));
    layer.querySelector('.tech-layer-content').inert = !isOpen;
  });
}

export function shiftLayer(dir) {
  const currentIndex = Math.max(0, LAYER_ORDER.indexOf(activeLayerId));
  const newIndex = (currentIndex + dir + LAYER_ORDER.length) % LAYER_ORDER.length;
  openLayer(LAYER_ORDER[newIndex]);
}


function renderTechDetail(layer, node) {
  const detail = document.getElementById(`tech-detail-${layer.id}`);
  if (!detail) return;
  const labels = getData('techstack').detailLabels;
  const spec = node.meta?.spec || {};

  detail.replaceChildren();
  const usageTitle = document.createElement('h4');
  usageTitle.textContent = labels.usage;
  const clearButton = document.createElement('button');
  clearButton.type = 'button';
  clearButton.className = 'tech-detail-close';
  clearButton.setAttribute('aria-label', labels.clearSelection);
  clearButton.textContent = '×';
  clearButton.addEventListener('click', event => {
    event.stopPropagation();
    const selectedSkill = detail.closest('.techstack-panel')?.querySelector('.tech-skill.is-selected');
    clearSelection();
    selectedSkill?.focus();
  });
  const usageText = document.createElement('p');
  usageText.textContent = node.meta?.usage || node.subtitle || '';
  const facts = document.createElement('div');
  facts.className = 'tech-detail-facts';

  [
    [labels.proficiency, spec.proficiency],
    [labels.experience, spec.experience]
  ].filter(([, value]) => value).forEach(([label, value]) => {
    const fact = document.createElement('p');
    const name = document.createElement('span');
    const result = document.createElement('strong');
    name.textContent = label;
    result.textContent = value;
    fact.append(name, result);
    facts.append(fact);
  });

  detail.append(clearButton, usageTitle, usageText, facts);
  detail.setAttribute('aria-hidden', 'false');
  detail.classList.remove('is-updating');
  void detail.offsetWidth;
  detail.classList.add('is-updating');
}

export function clearSelection() {
  const panel = document.querySelector('.techstack-panel');
  panel?.querySelectorAll('.tech-layer').forEach(layer => layer.classList.remove('has-selection'));
  panel?.querySelectorAll('.tech-skill').forEach(button => {
    button.classList.remove('is-selected');
    button.setAttribute('aria-pressed', 'false');
  });
  panel?.querySelectorAll('.tech-selected-detail').forEach(detail => {
    detail.replaceChildren();
    detail.setAttribute('aria-hidden', 'true');
    detail.classList.remove('is-updating');
  });
}

function selectHobbyImage({ hobbyId, imageIndex, direction }) {
  const panel = document.querySelector('.hobbies-panel');
  const hobby = getData('hobbies').tiles.find(tile => tile.id === hobbyId);
  if (!panel || !hobby?.images.length) return;

  const activeHobby = panel.dataset.activeHobby;
  const previousIndex = activeHobby === hobbyId
    ? Number(panel.dataset.activeImage) || 0
    : 0;
  const nextIndex = Number.isInteger(imageIndex)
    ? imageIndex
    : (previousIndex + direction + hobby.images.length) % hobby.images.length;
  const photoIndex = Math.max(0, Math.min(nextIndex, hobby.images.length - 1));
  const photo = hobby.images[photoIndex];

  panel.dataset.activeHobby = hobby.id;
  panel.dataset.activeImage = String(photoIndex);
  const mainImage = panel.querySelector('.hobby-main-image');
  mainImage.classList.add('is-changing');
  mainImage.src = photo.src;
  mainImage.alt = photo.alt;
  requestAnimationFrame(() => requestAnimationFrame(() => mainImage.classList.remove('is-changing')));
  panel.querySelector('.hobby-photo-caption').textContent = photo.alt;
  panel.querySelector('.hobby-photo-count').textContent = `${photoIndex + 1} / ${hobby.images.length}`;
  panel.querySelector('.hobby-title').textContent = hobby.label;
  panel.querySelector('.hobby-description').textContent = hobby.detail;

  panel.querySelectorAll('.hobby-option').forEach(option => {
    const isSelected = option.dataset.hobbyId === hobby.id;
    option.classList.toggle('is-selected', isSelected);
    option.setAttribute('aria-pressed', String(isSelected));
  });

  const thumbnails = panel.querySelector('.hobby-thumbnails');
  thumbnails.replaceChildren(...hobby.images.map((image, index) => {
    const thumbnail = document.createElement('button');
    thumbnail.type = 'button';
    thumbnail.className = `hobby-thumbnail${index === photoIndex ? ' is-selected' : ''}`;
    thumbnail.setAttribute('aria-label', image.alt);
    thumbnail.setAttribute('aria-pressed', String(index === photoIndex));
    thumbnail.dataset.hobbyImage = String(index);
    const thumbnailImage = document.createElement('img');
    thumbnailImage.src = image.src;
    thumbnailImage.alt = '';
    thumbnail.append(thumbnailImage);
    thumbnail.addEventListener('click', event => {
      event.stopPropagation();
      selectHobbyImage({ hobbyId: hobby.id, imageIndex: index });
    });
    return thumbnail;
  }));
}




/* #################################################### */
/* IDENTITY */
/* #################################################### */

export function switchModulePhase(phase){
  const activePhase = document.querySelector('.phase-content.active');
  const currentPhase = Number(activePhase?.className.match(/identity-phase-(\d+)/)?.[1]);
  const slideDirection = phase > currentPhase ? 'slide-left' : 'slide-right';

  // Hide all phases
  document.querySelectorAll('.phase-content').forEach(el => {
    el.classList.remove('active', 'slide-left', 'slide-right');
  });
  document.querySelectorAll('.phase-btn').forEach(el => el.classList.remove('active'));

  // Show selected phase
  document.querySelector(`.identity-phase-${phase}`).classList.add('active', slideDirection);
}

export function closeHobbyModal({ restoreFocus = true } = {}) {
  const modal = document.querySelector('.hobby-embedded-modal');
  if (!modal) return;
  modal.classList.remove('active');
  modal.setAttribute('aria-hidden', 'true');
  if (restoreFocus) activeHobbyTrigger?.focus();
  activeHobbyTrigger = null;
}

export function openHobbyModal(hobbyId) {
  const modal = document.querySelector('.hobby-embedded-modal');
  const imgStack = modal?.querySelector('.modal-left-stack');
  const infoPanel = modal?.querySelector('.modal-right-info');
  const hobby = getData('hobbies').tiles.find(tile => tile.id === hobbyId);
  if (!modal || !imgStack || !infoPanel || !hobby) return;

  activeHobbyTrigger = document.activeElement;
  imgStack.innerHTML = hobby.images.map(image => `
    <figure class="modal-img-item">
      <img src="${image.src}" alt="${image.alt}">
    </figure>
  `).join('');

  infoPanel.innerHTML = `
    <div class="modal-info-header">${hobby.label}</div>
    <div class="modal-info-subtitle">${hobby.subtitle}</div>
    <div class="modal-divider"></div>
    <p class="modal-info-text">${hobby.detail}</p>
    <div class="modal-info-section-title">${hobby.highlightsLabel}</div>
    <ul class="hobby-stats-list">
      ${hobby.highlights.map(highlight => `<li><i class="ph ph-check-circle"></i>${highlight}</li>`).join('')}
    </ul>
  `;

  modal.setAttribute('aria-label', `${hobby.label} ${getData('hobbies').dialogLabel}`);
  modal.setAttribute('aria-hidden', 'false');
  modal.classList.add('active');
  modal.querySelector('.modal-close-x')?.focus();
}

/* #################################################### */
/* beyond the screen */
/* #################################################### */
export function selectEducationNode(nodeId) {
  const education = getData('education');
  const nodes = education.nodes;
  const data = nodes[nodeId];
  if (!data) return;

  for (let i = 0; i < nodes.length; i++) {
    const node = document.querySelector(`.tnode-${i}`);
    node?.classList.toggle('active', i === nodeId);
    node?.setAttribute('aria-pressed', String(i === nodeId));
  }

  updateTimelineLine()

  const html = `
    <div class="milestone-header">
      <div>
        <div class="milestone-year">${data.date}</div>
        <div class="milestone-title">${data.company}</div>
        <div class="milestone-track">${data.role}</div>
      </div>
      <div class="milestone-badge">${education.milestoneLabel} 0${nodeId+1} / 0${nodes.length}</div>
    </div>
    <div class="milestone-desc">${data.desc}</div>
    <div class="milestone-list-title">${education.focusLabel}</div>
    <ul class="milestone-list">
      ${data.highlights.map(h => `<li><i class="ph ph-check-circle"></i> ${h}</li>`).join('')}
    </ul>
  `;
  const milestoneCard = document.querySelector('.milestone-card');
  if (milestoneCard) {
    milestoneCard.innerHTML = html;
    milestoneCard.setAttribute('aria-label', `${data.company}, ${data.date}`);
    milestoneCard.scrollTop = 0;
  }
}

/* #################################################### */
/* IDENTITY */
/* #################################################### */

function createGithubStat(label, val){
  const stat = document.createElement('div');
  stat.className = 'github-stat';

  const value = document.createElement('span');
  value.className = 'github-stat-val';
  value.textContent = val;

  const labelElement = document.createElement('span');
  labelElement.className = 'github-stat-label';
  labelElement.textContent = label;

  stat.append(value, labelElement);
  return stat;
} 

function formatGithubDate(timestamp) {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return timestamp;

  const day = String(date.getUTCDate()).padStart(2, '0');
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const year = date.getUTCFullYear();
  return `${day}-${month}-${year}`;
}

 export async function fetchGitHubData(forceRefresh = false) {
  const username = 'Jordieboyz'
    const grid = document.querySelector('.github-projects-grid');
    if (!grid) return 

    const refreshIcon = document.querySelector('.refresh-icon');
    const statsContainer = document.querySelector('.github-stats-container')
    
    if (statsContainer) statsContainer.innerHTML = ''
    if (refreshIcon) refreshIcon.classList.add('spinning');

    // Display Skeleton Loading State
    grid.innerHTML = Array(4).fill(0).map(() => `
      <div class="repo-skeleton">
        <div style="width: 50%; height: 16px; background: rgba(255,255,255,0.1); border-radius: 4px;"></div>
        <div style="width: 90%; height: 12px; background: rgba(255,255,255,0.06); border-radius: 4px;"></div>
        <div style="width: 30%; height: 12px; background: rgba(255,255,255,0.06); border-radius: 4px;"></div>
      </div>
    `).join('');
    
      try {
        // 1. Fetch User Profile Details
        const userRes = await fetch(`https://api.github.com/users/${username}`);
        if (userRes.ok) {
          const userData = await userRes.json();
          if (userData.bio) document.querySelector('.github-bio').innerText = userData.bio;
          // put the two stats in here, choose whatever and update accordingly
          if (userData.public_repos !== undefined) statsContainer.append(createGithubStat(modulesData.find(p => p.id == 'github').content.stats[0].label, userData.public_repos));
          // if (userData.followers !== undefined) document.querySelector('.github-stat-followers').innerText = userData.followers;
          if (userData.avatar_url) document.querySelector('.github-avatar').src = userData.avatar_url;
        }

        // 2. Fetch Public Repositories (Sorted by updated date)
        const reposRes = await fetch(`https://api.github.com/users/${username}/repos?sort=updated&per_page=2`);
        
        if (!reposRes.ok) throw new Error(`GitHub API HTTP ${reposRes.status}`);

        const reposData = await reposRes.json();
        
        if (Array.isArray(reposData) && reposData.length > 0) {
          if (reposData[0].pushed_at !== undefined) {
            statsContainer.append(createGithubStat(modulesData.find(p => p.id == 'github').content.stats[1].label, formatGithubDate(reposData[0].pushed_at)));
          }
          renderRepositories(reposData);
        }
        
        window.githubDataLoaded = true;
      } catch (err) {
        console.warn('GitHub API Live Sync standard fallback activated:', err);
      } finally {
        if (refreshIcon) refreshIcon.classList.remove('spinning');
      }
    }

    const languageColors = {
      'C++': '#f34b7d',
      'C': '#555555',
      'C#': '#178600',
      'Python': '#3572A5',
      'JavaScript': '#f1e05a',
      'TypeScript': '#3178c6',
      'HTML': '#e34c26',
      'CSS': '#563d7c',
      'Rust': '#dea584',
      'Assembly': '#6E4C13'
    };

    function renderRepositories(repos) {
      const grid = document.querySelector('.github-projects-grid');
      
      grid.innerHTML = repos.map(repo => {
        const langColor = languageColors[repo.language] || '#38bdf8';
        const langName = repo.language || 'System Code';

        return `
          <div class="repo-card">
            <div>
              <div class="repo-header">
                <a href="${repo.html_url}" target="_blank" rel="noopener noreferrer" class="repo-name">
                  <i class="ph ph-folder-simple"></i>
                  ${repo.name}
                </a>
                <i class="ph ph-arrow-square-out" style="color: #64748b; font-size: 14px;"></i>
              </div>
              <p class="repo-desc">${repo.description || 'No description provided for this public system module.'}</p>
            </div>

            <div class="repo-footer">
              <div class="repo-lang">
                <span class="lang-dot" style="background-color: ${langColor};"></span>
                <span>${langName}</span>
              </div>

              <div class="repo-metrics">
                <div class="repo-metric" title="Stars">
                  <i class="ph ph-star" style="color: #f59e0b;"></i>
                  <span>${repo.stargazers_count || 0}</span>
                </div>
                <div class="repo-metric" title="Forks">
                  <i class="ph ph-git-fork" style="color: #94a3b8;"></i>
                  <span>${repo.forks_count || 0}</span>
                </div>
              </div>
            </div>
          </div>
        `;
      }).join('');
    }