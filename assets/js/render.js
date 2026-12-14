import { DATA, localTranslations } from "content-data"
import { APP_EVENTS, emit } from "./events.js";

export class ElementBuilder {
  static tags = [
    'div', 'span', 'button', 'i', 'li', 'article', 'section',
    'h1', 'h2', 'h3', 'h4', 'p', 'a', 'img', 'ul', 'dl', 'dt', 'dd', 'dialog',
    'figure', 'figcaption',
  ];

  static voidElements = new Set([
    'img', 'input', 'br', 'hr', 'meta', 'link'
  ]);

  static rawHTML(html) {
    const template = document.createElement('template');
    template.innerHTML = html;
    return template.content.cloneNode(true);
  }

  static create(selector, children = [], extraClasses = '', attrs = {}) {
    if (typeof extraClasses === 'object' && !Array.isArray(extraClasses)) {
      attrs = extraClasses;
      extraClasses = '';
    }

    if (typeof children === 'object' && !Array.isArray(children) && !(children instanceof Node)) {
      attrs = children;
      children = [];
    }

    if (ElementBuilder.voidElements.has(selector)) {
      children = [];
    }

    const el = document.createElement(selector);

    // --- classes ---
    if (extraClasses) {
      el.className = extraClasses;
    }

    // --- attributes ---
    Object.entries(attrs || {}).forEach(([key, value]) => {
      const k = key.toLowerCase()
      
      if (k.startsWith('on') && typeof value === 'function') {
        el.addEventListener(k.slice(2), value);
        return;
      }
      el.setAttribute(key, value);
    });

    // --- children ---
    if (!Array.isArray(children)) {
      children = [children];
    }

    children.flat().forEach(child => {
      if (!child && child !== 0) return;

      if (typeof child === 'string' || typeof child === 'number') {
        el.append(child);
      } else {
        el.appendChild(child);
      }
    });

    return el;
  }
}

const elements = Object.fromEntries(
  ElementBuilder.tags.map(tag => [
    tag, (cls = '', children = [], attrs = {}) =>
      ElementBuilder.create(tag, children, cls, attrs)
  ])
);

const ph_icon = (icon, cls = '') => i(`ph ph-${icon} ${cls}`.trim());

function getProjectCategories(project) {
  const categories = project.categories ?? project.category;
  return (Array.isArray(categories) ? categories : [categories])
    .filter(category => typeof category === 'string' && category.trim());
}

function getPrimaryProjectCategory(project) {
  return getProjectCategories(project)[0] ?? '';
}

export function select(el, all = false) {
  el = el.trim();
  if (all) return [...document.querySelectorAll(el)];
  if (el === "window") return window;
  return document.querySelector(el);
}

const html = content => ElementBuilder.rawHTML(content);
const {
  div, span, button, i, li, article, section,
  h2, h3, h4, p, a, img, ul, dialog, figure, figcaption
} = elements;

class BaseRenderer {
    constructor(data, parent, options = {}) {
        this.data = data;
        this.parent = parent;
        this.options = options;

        this.isList = Array.isArray(this.data)


        this.validate();   
        this.init();
        this.run();
        this.post();
    }

    validate() {
        if (!this.data || Object.keys(this.data).length === 0) {
          throw new Error(`${this.constructor.name}: No data found!`)
        }
    }

    render() {
        throw new Error(`${this.constructor.name} must implement render()` );
    }

    renderList(){
      return this.data.map((item, idx) => {
        return this.renderItem(item, idx)
      });
    };

    renderItem(item, idx){
      const preservedData = this.data
      const preservedOptions = this.options

      this.data = item
      this.options = {...this.options, idx};
      
      try { 
        return this.render();
      } finally {
        this.data = preservedData
        this.options = preservedOptions
      }
    }
    
    mount(element){
        if (!this.parent) return

        if (Array.isArray(element)) {
            this.parent.replaceChildren(...element)
            return 
        }
        this.parent.replaceChildren(element);
    }

    init(){}

    run(){
      const result = this.isList 
        ? this.renderList() 
        : this.render()
      
      this.mount(result)
      return result
    }

    post(){}

    create(tag, className, props = {}){
        return Object.assign(document.createElement(tag), {
            className, ...props
        })
    }
}

const translations = (item, component='components', type='dynamic') => {
  return localTranslations[component]?.[type]?.[item] ?? item };

export class TelemetryRenderer extends BaseRenderer {
  render(){
    return div('telemetry-item', [
      div('telemetry-label', [
        i(`ph ${this.data.icon}`),
        span('telemetry-name', this.data.name )
      ]),
      div('telemetry-value', this.data.value, 
        { style: `color: ${this.data.customColor}`}
      )
    ])
  }
}

export class ModuleRenderer extends BaseRenderer {

  selectModule(idx){
    switch (idx) {
      case 0:
        return this.identityModule();
      case 1:
        return this.hobbiesModule();
      case 2:
        return this.techStackModule();
      case 3:
        return this.educationModule();
      case 4:
        return this.githubModule();
      case 5:
        return this.contactModule();
      default:
        return null;
    }
  }

  render() {
    return div('picker-item-wrapper', [
      div('picker-item', [
        div('icon-box', [
          i(`ph ${this.data.icon}`)
        ]),
        div('label-group', [
          span('label-text', this.data.label),
          span('label-subtext', this.data.shortDesc),
        ]),
        div('panel-content-wrapper', this.selectModule(this.options.idx))
      ], {
        role: 'button',
        tabindex: '0',
        'aria-label': this.data.label,
        'aria-pressed': String(this.options.idx === 0)
      })
    ], { 'data-idx': this.options.idx }
    );
  }

  identityModule(){
    const [degree, mission, role, also] = this.data.content.specs;

    return div('panel-content identity-panel',[
      p('identity-lede', html(this.data.content.intro)),
      div('identity-facts', [
        div('identity-fact identity-degree', [
          span('identity-fact-label', [i(degree.icon), degree.label]),
          span('identity-fact-value', degree.value),
          div('identity-progress', [
            span('', [], { style: `width: ${this.data.content.degreeProgress}%` })
          ], { role: 'progressbar', 'aria-label': degree.label, 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(this.data.content.degreeProgress) }),
          span('identity-fact-meta', this.data.content.degreeTimeline)
        ]),
        div('identity-fact', [
          span('identity-fact-label', [i(mission.icon), mission.label]),
          span('identity-fact-value', mission.value),
          span('identity-fact-meta', [
            span('', `${this.data.content.statusLabel}: `),
            this.data.content.missionStatus
          ])
        ]),
        ...[role, also].map(spec => div('identity-fact', [
          span('identity-fact-label', [i(spec.icon), spec.label]),
          span('identity-fact-value', spec.value)
        ]))
      ]),
      div('identity-recruitment', [
        span('', [], { 'aria-hidden': 'true' }),
        p('', this.data.content.recruitmentStatus)
      ])
    ])
  }
  
  hobbiesModule(){
    const tiles = this.data.content.tiles;
    const selected = tiles[0];
    const firstImage = selected.images[0];

    return div('panel-content hobbies-panel', [
      div('hobby-gallery', [
        div('hobby-options', tiles.map((tile, index) =>
          button(`hobby-option${index === 0 ? ' is-selected' : ''}`, [
            i(tile.icon),
            span('', tile.label)
          ], {
            type: 'button',
            'data-hobby-select': '',
            'data-hobby-id': tile.id,
            'aria-pressed': String(index === 0),
            onclick: event => {
              event.stopPropagation();
              emit(event.currentTarget, APP_EVENTS.MODULE_HOBBY_SELECT_IMAGE, {
                hobbyId: tile.id,
                imageIndex: 0
              });
            }
          })
        )),
        div('hobby-gallery-main', [
          div('hobby-photo-column', [
            div('hobby-photo-stage', [
              img('hobby-main-image', [], {
                src: firstImage.src,
                alt: firstImage.alt
              }),
              span('hobby-photo-caption', firstImage.alt),
              span('hobby-photo-count', `1 / ${selected.images.length}`, { 'aria-live': 'polite' }),
              button('hobby-photo-arrow is-previous', ph_icon('caret-left'), {
                type: 'button',
                'aria-label': this.data.content.galleryLabels.previous,
                onclick: event => {
                  event.stopPropagation();
                  emit(event.currentTarget, APP_EVENTS.MODULE_HOBBY_SELECT_IMAGE, {
                    hobbyId: event.currentTarget.closest('.hobbies-panel').dataset.activeHobby,
                    direction: -1
                  });
                }
              }),
              button('hobby-photo-arrow is-next', ph_icon('caret-right'), {
                type: 'button',
                'aria-label': this.data.content.galleryLabels.next,
                onclick: event => {
                  event.stopPropagation();
                  emit(event.currentTarget, APP_EVENTS.MODULE_HOBBY_SELECT_IMAGE, {
                    hobbyId: event.currentTarget.closest('.hobbies-panel').dataset.activeHobby,
                    direction: 1
                  });
                }
              })
            ]),
            div('hobby-thumbnails', selected.images.map((image, index) =>
              button(`hobby-thumbnail${index === 0 ? ' is-selected' : ''}`, [
                img('', [], { src: image.src, alt: '' })
              ], {
                type: 'button',
                'aria-label': image.alt,
                'aria-pressed': String(index === 0),
                'data-hobby-image': String(index),
                onclick: event => {
                  event.stopPropagation();
                  emit(event.currentTarget, APP_EVENTS.MODULE_HOBBY_SELECT_IMAGE, {
                    hobbyId: event.currentTarget.closest('.hobbies-panel').dataset.activeHobby,
                    imageIndex: index
                  });
                }
              })
            ))
          ]),
          div('hobby-copy', [
            h3('hobby-title', selected.label),
            p('hobby-description', selected.detail)
          ])
        ])
      ])
    ], {
      'data-active-hobby': selected.id,
      'data-active-image': '0'
    })
  }

  techStackModule(){
    const content = this.data.content;

    function createSkillButton(layer, skill, isSelected){
      const tech = DATA.proglangs.find(entry => entry.id === skill.id) ?? {};
      const hasSvgLogo = typeof tech.svg === 'string' && tech.svg.trim().toLowerCase().endsWith('.svg');

      return button(`tech-skill${isSelected ? ' is-selected' : ''}`, [
          span('tech-skill-logo', hasSvgLogo
            ? img('', [], { src: tech.svg, alt: '' })
            : [i(tech.icon || 'ph ph-code')]
          ),
          span('tech-skill-copy', [
            span('tech-skill-name', tech.title || skill.id),
            span('tech-skill-subtitle', tech.subtitle || '')
          ])
        ], {
          type: 'button',
          'aria-label': tech.title || skill.id,
          'aria-pressed': String(isSelected),
          'data-layer-id': layer.id,
          'data-skill-id': skill.id,
          onclick: event => {
            event.stopPropagation();
            emit(event.currentTarget, APP_EVENTS.MODULE_TECHSTACK_SELECT_NODE, {
              layerId: layer.id,
              skillId: skill.id
            });
          },
          style: `--node-color: ${tech.color || layer.color.light};`
        });
    }

    function createLayer(layer, layerIndex){
      const isOpen = false;
      const layerContent = div('tech-layer-content', [
        div('tech-layer-inner', [
          div('tech-skill-grid', layer.techskill.map((skill, index) =>
            createSkillButton(layer, skill, isOpen && index === 0)
          )),
          div('tech-selected-detail', [], {
            id: `tech-detail-${layer.id}`,
            'aria-live': 'polite',
            'aria-hidden': 'true'
          })
        ])
      ], { id: `tech-layer-content-${layer.id}` });
      layerContent.inert = !isOpen;

      return div(`tech-layer${isOpen ? ' is-open' : ''}`, [
        button('tech-layer-toggle', [
          span('tech-layer-number', layer.id.slice(-1)),
          span('tech-layer-heading', [
            span('tech-layer-name', layer.label),
            span('tech-layer-hint', content.layerHints[layerIndex])
          ]),
          span('tech-layer-logos', layer.techskill.map(skill => {
            const tech = DATA.proglangs.find(entry => entry.id === skill.id) ?? {};
            return typeof tech.svg === 'string'
              ? img('', [], { src: tech.svg, alt: '', 'aria-hidden': 'true' })
              : i(tech.icon || 'ph ph-code');
          })),
          span('tech-layer-chevron', ph_icon('caret-down'))
        ], {
          type: 'button',
          'aria-expanded': String(isOpen),
          'aria-controls': `tech-layer-content-${layer.id}`,
          onclick: event => {
            event.stopPropagation();
            emit(event.currentTarget, APP_EVENTS.MODULE_TECHSTACK_SHIFT_LAYER, {
              layerId: layer.id
            });
          }
        }),
        layerContent
      ], { 'data-layer-id': layer.id, style: `--layer-color: ${layer.color.light};` });
    }

    return div('panel-content techstack-panel', [
      p('techstack-intro', html(content.intro)),
      div('tech-layers', content.layers.map(createLayer))
    ]);
  }

  educationModule(){
    function createTimelineNode(node, idx){
      return button(`timeline-node tnode-${idx} ${idx == 0 ? 'active' : ''}`,[
        div('timeline-dot', [
          div('timeline-dot-inner')
        ]),
        div('timeline-title', node.date),
        div('timeline-subtitle', node.company)
      ], {
        type: 'button',
        'aria-pressed': String(idx === 0),
        onclick : (e) => { 
          e.stopPropagation(); 
          emit(e.currentTarget, APP_EVENTS.MODULE_EDUCATION_SELECT_NODE, 
            {
              nodeIdx : idx
            }
          )
        }
      })
    }
    
    return div('panel-content education-panel', [ 
      p('intro-headline education-intro', this.data.content.intro),
      div('timeline-track', [
        div('timeline-line-bg',[
          div('timeline-line-fill')
        ])
      ]),
      div('timeline-nodes', this.data.content.nodes.map((n,i) => createTimelineNode(n, i) )),
      div('milestone-card', [], {
        role: 'region',
        tabindex: '0'
      })
    ])
  }

  githubModule(){

    return div('panel-content github-panel', [ 
      div('github-card', [
        img('github-avatar', [], { 
          src : 'https://github.com/Jordieboyz.png', 
          alt : this.data.title 
        }),
        div('github-info',[
          div('github-username', `@${this.data.content.username}`),
          div('github-bio', this.data.content.bio)
        ]),
        div('github-stats-container'),
      ]),
      div('github-controls-bar',[
        div('github-section-title', [
          ph_icon('git-branch'),
          span('', 'Repositories')
        ]),
        div('github-actions', [
          button('btn-refresh', [
            i('refresh-icon ph ph-arrows-clockwise'),
            span('', translations('btn.github.refresh', 'about'))
          ], {
            onclick : (e) => { 
              e.stopPropagation(); 
              emit(e.currentTarget, APP_EVENTS.MODULE_GITHUB_FETCH_DATA, 
                {
                  forceRefresh : true
                }
              )
            }
          })
        ])
      ]),
      div('github-projects-grid')
    ])
  }

  contactModule(){
    const email = this.data.content.email || DATA.sociallinksData.mail.href;
    const emailAddress = email.replace(/^mailto:/, '');
    const linkedIn = DATA.sociallinksData.linkedin;
    const github = DATA.sociallinksData.github;

    return div('panel-content contact-module', [ 
      div('header-content', [
        h2('contact-title', this.data.content.title),
        p('contact-intro', html(this.data.content.intro))
      ]),
      div('contact-card', [
        div('contact-card-copy', [
          span('contact-eyebrow', this.data.content.eyebrow),
          h3('contact-card-title', this.data.content.prompt),
          p('contact-card-text', emailAddress)
        ]),
        a('contact-email-link', [
          ph_icon('envelope-simple'),
          span('', this.data.content.emailAction)
        ], {
          href: email,
          'aria-label': `${this.data.content.emailAction}: ${emailAddress}`
        })
      ]),
      div('contact-links', [
        a('contact-link', [
          ph_icon('linkedin-logo'),
          span('', 'LinkedIn'),
          ph_icon('arrow-up-right')
        ], {
          href: linkedIn.href,
          target: '_blank',
          rel: 'noopener noreferrer'
        }),
        a('contact-link', [
          ph_icon('github-logo'),
          span('', 'GitHub'),
          ph_icon('arrow-up-right')
        ], {
          href: github.href,
          target: '_blank',
          rel: 'noopener noreferrer'
        })
      ])
    ])
  }
}

export class CategoryRenderer extends BaseRenderer {
  project_count(id) {
    return this.options.projects.filter(project =>
      getProjectCategories(project).includes(id)
    ).length
  }

  createMobileButtons(className, label){
    return button(className, [
      span(`${className}-copy`, [
        span(`${className}-label`, label),
        span(`${className}-current`, '')
      ]),
      ph_icon('caret-down')
    ],{
       type: 'button',
       'aria-haspopup': 'dialog',
       'aria-controls': 'project-selection-dialog',
       'aria-expanded': 'false',
       onClick : (e) => {
          e.stopPropagation(); 
          emit(e.currentTarget, APP_EVENTS.OPEN_SELECTION, { open : label.toLowerCase() })
        } 
    });
  }

  createDialog(){
    const projectDialog = dialog('project-category-dialog',[
      div('project-category-dialog-header',[
        h2('project-category-dialog-title', translations('dialog.title', 'projects')),
        button('category-dialog-close', ph_icon('x'),{
          type: 'button',
          'aria-label': 'Close project selection',
          onclick : (e) => {
            e.stopPropagation()
            emit(e.currentTarget, APP_EVENTS.CLOSE_SELECTION)
          }
        })
      ]),
      div('project-category-dialog-panel',[
        section('project-drawer-group project-category-group'),
        section('project-drawer-group project-selection-group')
      ])
    ], { id: 'project-selection-dialog' })
    projectDialog.addEventListener('close', () => {
      document.querySelectorAll('.mobile-buttons button').forEach(toggle =>
        toggle.setAttribute('aria-expanded', 'false')
      );
    });
    const closeProjectDialog = () => {
      document.querySelectorAll('.mobile-buttons button').forEach(toggle =>
        toggle.setAttribute('aria-expanded', 'false')
      );
      if (projectDialog.open) projectDialog.close();
    };
    projectDialog.addEventListener('click', event => {
      if (event.target === projectDialog) closeProjectDialog();
    });
    projectDialog.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeProjectDialog();
      }
    });
    return projectDialog;
  }

  post(){
    const buttonParent = select('.mobile-buttons');
    const projectAside = select('#projects .project-index');
    const projectIndex = select('.project-category-dialog .idx') || select('#projects .idx');
    const projectIndexHeading = select('.project-index-heading');
    let projectDialog = select('.project-category-dialog');

    if(this.options.isMobileLayout){
      if(!projectDialog){
        projectDialog = this.createDialog();
        document.body.append(projectDialog);
      }
      projectDialog.querySelector('.project-category-group')
        .replaceChildren(...this.parent.children);
      projectDialog.querySelector('.project-selection-group')
        .replaceChildren(projectIndexHeading, projectIndex);
      buttonParent.replaceChildren(
        this.createMobileButtons('category-toggle', translations("dialog.toggle.title", 'projects')),
        this.createMobileButtons('project-toggle', 'Project')
      );
      buttonParent.hidden = false;
      this.parent.hidden = true;
      return;
    }

    if(projectDialog){
      if(projectDialog.open) projectDialog.close();
      this.parent.replaceChildren(
        ...projectDialog.querySelector('.project-category-group').children
      );
      projectAside.append(projectIndexHeading, projectIndex);
      projectDialog.remove();
    }
    buttonParent.replaceChildren();
    buttonParent.hidden = true;
    this.parent.hidden = false;
  }

  render(){
    const btnKey = this.data.id
    console.log('running filter')
    return button('filter-button',[ 
        span('category-label',this.data.title),
        span('category-total', btnKey == 'all' ? this.options.projects.length : this.project_count(btnKey))
      ] , {
        'data-cat' : btnKey,
        style : `--accent: ${this.data.customColor}`,
        onclick : (e) => { 
          e.stopPropagation(); 
          emit(e.currentTarget, APP_EVENTS.PROJECT_CATEGORY_SELECT, 
            {
              btnKey : btnKey,
              catBtn : e.currentTarget
            }
          )
        }
      }
    )
  };
}

export class ProjectListRenderer extends BaseRenderer {
  render(){
    const projId = this.data.id
    const categories = getProjectCategories(this.data);
    const accent = DATA.categories.find(category => category.id === categories[0])?.customColor ?? 'var(--color-primary)';
    return li('project-list-item',[
      a('', [
        span('project-list-item-title', this.data.title),
        span('project-list-item-date', this.data.date  ? this.data.date : translations('project.status.dev', 'projects'))
      ], {
        href : '#'+this.data.id
      })
    ], {
      onClick : (e) => {
        e.stopPropagation()
        emit(e.currentTarget, APP_EVENTS.SELECT_PROJECT, { el : e.currentTarget, pId : projId })
      },
      'data-cat' : categories.join(' '),
      style: `--accent : ${accent}`}
    )
  } 
}

export class ProjectRenderer extends BaseRenderer {
  createTags(){
    return (this.data.tags ?? []).map(tag =>
      span('tag', tag)
    )
  }
  
  render(){
    const pId = this.data.id;
    const categories = getProjectCategories(this.data);
    const primaryCategory = categories[0];
    const accent = this.options.categories.find(category => category.id === primaryCategory)?.customColor ?? 'var(--color-primary)';
    const technologies = (this.data.relProgLang ?? [])
      .map(id => DATA.proglangs.find(language =>
        language.id === (id === 'javascript' ? 'js' : id)
      ))
      .filter(Boolean);
    const links = (this.data.links ?? [])
      .filter(link => typeof link.web === 'string' && link.web.trim());
    const sourceLinks = links.filter(link => link.icon === 'github-logo');
    const externalLinks = links.filter(link => link.icon !== 'github-logo');
    const renderLinks = (items, type) => items.map(link =>
      a(`project-card-resource-link project-card-resource-${type}`, [
        ph_icon(link.icon),
        span('project-card-resource-name', link.site),
        span('project-card-resource-type', translations(
          type === 'source' ? 'project.card.source-code' : 'project.card.external-link',
          'projects'
        ))
      ], {
        href: link.web,
        target: '_blank',
        rel: 'noopener noreferrer'
      })
    );
    const linkGroups = [
      sourceLinks.length ? div('project-card-link-group', [
        span('project-card-head', translations('project.card.external-heading', 'projects')),
        div('project-card-link-list', renderLinks(sourceLinks, 'source'))
      ]) : '',
      externalLinks.length ? div('project-card-link-group', [
        span('project-card-head', translations('project.card.external-heading', 'projects')),
        div('project-card-link-list', renderLinks(externalLinks, 'external'))
      ]) : ''
    ];

    return div('project-item', [
      div('card-image-container', img('', [], { src: this.data.banner, alt: this.data.title })),
      div('project-content', [
        div('project-card-main', [
          div('project-card-summary', [
            h2('project-card-title', [
              ph_icon(this.data.icon),
              this.data.title
            ]),
            p('project-card-focus', this.data.focus),
            div('project-card-summary-divider', [], { 'aria-hidden': 'true' }),
            p('project-card-description', this.data.short)
          ]),
          div('project-card-details', [
            div('project-card-stack', [
              span('project-card-head', translations('project.card.stack-heading', 'projects')),
              ul('project-card-langs', technologies.map(language =>
                li('', [
                  img('project-card-language-logo', [], {
                    src: language.svg,
                    alt: '',
                    'aria-hidden': 'true'
                  }),
                  span('', language.title)
                ])
              ))
            ]),
            ...linkGroups
          ])
        ])
      ]),
      div('project-card-footer', [
        span('project-card-footer-label', translations('project.card.case-label', 'projects')),
        a('project-card-case-btn', [
          span('', translations('btn.show.more', 'projects')),
          ph_icon('arrow-right')
        ], {
          href: `#/${this.data.id}`,
          onClick: (e) => {
            e.stopPropagation();
            e.preventDefault();
            emit(e.currentTarget, APP_EVENTS.PROJECT_SHOW_CASE, {
              projId: pId
            });
          }
        })
      ])
    ], {
      // hidden : false,
      'data-cat' : categories.join(' '),
      'data-id' : pId,
      style: `--accent : ${accent}`}
    );
  }
}

export class ProjectCaseRenderer extends BaseRenderer {
  render(){
    const categoryNames = getProjectCategories(this.data)
      .map(id => DATA.categories.find(category => category.id === id)?.title ?? id)
      .filter(Boolean);
    const technologies = (this.data.relProgLang ?? [])
      .map(id => DATA.proglangs.find(language =>
        language.id === (id === 'javascript' ? 'js' : id)
      )?.title ?? id)
      .filter(Boolean);
    const isCompleted = Boolean(this.data.date);
    const descriptionComplete = this.data.descriptionComplete !== false;
    const metaItem = (label, value, className = '') => div(`case-meta-item ${className}`.trim(), [
      span('case-meta-label', translations(label, 'projects')),
      span('case-meta-value', value)
    ]);
    const renderCaseSections = () => this.data.case.map(c => {
      const sectionContent = Array.isArray(c.content)
        ? c.content.map(paragraph => p('section-text', paragraph))
        : [p('section-text', c.content)];

      const sectionImage = c.image
        ? figure('case-image', [
          img('', [], { src: c.image.src, alt: c.image.alt }),
        ]) : '';

      const caseSection = section('cs', [
        h2('section-title', c.title),
        div(c.layout, [
          div('', sectionContent),
          sectionImage
        ]),
      ]);
      caseSection.id = c.id;
      return caseSection;
    });
    return div('project-case-content', [
      div('cs-head', [
        div('card-image-container case-header-banner',
          img('',[],{ src : this.data.banner, alt : this.data.title })
        ),
        div('case-header-card', [
          h2('case-header-title', this.data.title),
          this.data.focus ? p('case-header-focus', this.data.focus) : '',
          div('case-header-divider'),
          div('case-header-meta', [
            metaItem(
              'case.meta.status',
              span(`case-header-status ${isCompleted ? 'is-completed' : 'is-in-development'}`,
                translations(isCompleted ? 'project.status.completed' : 'project.status.dev', 'projects')
              )
            ),
            metaItem('case.meta.timeline', this.data.date || translations('case.meta.ongoing', 'projects')),
            categoryNames.length ? metaItem('case.meta.category', categoryNames.join(' · '), 'case-meta-category') : '',
            technologies.length ? metaItem('case.meta.tech-stack', technologies.join(' / '), 'case-meta-tech-stack') : ''
          ])
        ]),
      ]),
      descriptionComplete ? renderCaseSections() : section('case-coming-soon', [
        div('case-coming-soon-copy', [
          span('case-coming-soon-label', [
            span('case-coming-soon-dot'),
            translations('project.case.placeholder.status', 'projects'),
            span('case-coming-soon-wait', [
              span('case-coming-soon-wait-dot'),
              span('case-coming-soon-wait-dot'),
              span('case-coming-soon-wait-dot')
            ], { 'aria-hidden': 'true' })
          ]),
          h2('case-coming-soon-title', translations('project.case.placeholder.title', 'projects')),
          p('case-coming-soon-message', translations('project.case.placeholder.message', 'projects'))
        ]),
        div('case-coming-soon-art', [
          div('case-coming-soon-sheet case-coming-soon-sheet-back'),
          div('case-coming-soon-sheet case-coming-soon-sheet-middle'),
          div('case-coming-soon-sheet case-coming-soon-sheet-front', [
            ph_icon('article', 'case-coming-soon-art-icon'),
            span('case-coming-soon-art-rule'),
            span('case-coming-soon-art-rule is-short'),
            span('case-coming-soon-stamp',
              translations('project.case.placeholder.stamp', 'projects')
            )
          ])
        ], { 'aria-hidden': 'true' })
      ])
    ])
  }
}

export class CategoryLinksRenderer extends BaseRenderer {
  render(){
    const catId = this.data.id
    return span('btn stat-pill', [i(`ph ${this.data.icon}`), this.data.title], 
    { 
      style: `--accent: ${this.data.customColor}`,
      onClick : (e) => {
        e.stopPropagation();
        emit(e.currentTarget, APP_EVENTS.CATEGORY_LINK_CLICKED, { catId : catId })
      } })
  }
}

export class CategorySelectionRenderer extends BaseRenderer {
  fetchProjects(id, limit = 3){
    this.projects = this.options.projects.filter(project =>
      getProjectCategories(project).includes(id)
    ).slice(0, limit);
  }

  project_count(id) {
    return this.options.projects.filter(project =>
      getProjectCategories(project).includes(id)
    ).length
  }

  render(){
    this.fetchProjects(this.data.id)
    const categoryId = this.data.id

    return div('tree-group',[
      div('btn category-header',[
        div('category-header-left',[ 
          ph_icon('caret-down category-chevron'),
          div('category-icon-dot', 
            i(`ph ${this.data.icon}`)
          ),
          span('category-title', this.data.title)
        ]),
        span('category-count-badge', Math.min(3, this.project_count(this.data.id)))
      ],{
        onClick : (e) => {
          e.stopPropagation();
          emit(e.currentTarget, APP_EVENTS.CATEGORY_SELECT, 
            {
              categoryId
            }
          )
        }
      }),

      div('project-sublist-wrapper',[
        div('project-sublist-inner',[
          div('project-sublist', this.projects.map(proj => 
            div('tree-project-item', [
              div('tree-project-item-left',[
                span('tree-file-ext', i(`ph ph-${proj.icon}`)),
                span('tree-project-name', proj.title)
              ]),
              span('tree-active-indicator')
            ],
            {
              'data-pid' : proj.id,
              onClick : (e) => { 
                e.stopPropagation();
                emit(e.currentTarget, APP_EVENTS.PROJECT_SELECT, {
                  categoryId,
                  projId : proj.id,
                })
              }
            })
          ))
        ])
      ])
    ], { 
      'data-cat' : categoryId,
      style: `--accent : ${this.data.customColor}`})
  }
}

export class CategoryDetailsPanel extends BaseRenderer {
  
  initializeButtonState(){
    if(!this.data.links.length){
      return a('btn btn-link private', [
        ph_icon('lock-key'), 
        span('', translations('btn.code.lock', 'home'))
      ])
    }
    const projLink = this.data.links[0]
    return a('btn btn-link public', [
      ph_icon(projLink.icon), 
      span('', 'Source Code')
    ],{
      href : projLink?.web ?? '',
      target : '_blank'
    })
  }

  // THis class always gets passed a single project object for display
  render(){   

    return this.options.placeholder ?  
      // placeholder
      div('placeholder-state', [
        div('placeholder-icon-wrap', ph_icon('cursor-click')),
        h3('placeholder-title', translations('placeholder.title', 'home')),
        p('placeholder-text', translations('placeholder.text', 'home')),
        div('placeholder-hint-chips', this.data.hintProj.map(p => 
          button('btn quick-pick-button', [
            span('quick-pick-label' , [
              i(`ph ph-${p.icon}`), 
              p.title
            ]),
            ph_icon('arrow-right')
          ], {
            style: `--accent : ${this.options.categories.find(c => c.id === getPrimaryProjectCategory(p))?.customColor ?? 'var(--color-primary)'}`,
            onClick : (e) => {
              e.stopPropagation();
              emit(e.currentTarget, APP_EVENTS.PROJECT_SELECT, {
                categoryId : getPrimaryProjectCategory(p),
                projId : p.id,
              })
            }
          })
        ))
      ]) 
    :  // project card 
    div('home-project-card',[
      div('card-header',
          button('close-icon-btn', ph_icon('x'), 
          {
            onClick : (e) => {
              e.stopPropagation();
              emit(e.currentTarget, APP_EVENTS.PROJECT_CLOSE)
            }
          }
        )
      ),
      div('banner-wrapper', 
        img('project-image', [], { src : this.data.banner})
      ),
      div('card-content',[
        div('main-content',[
          div('content-left', [
            span('', [
              i(`ph ph-${this.data.icon}`),
              h2('project-title', this.data.title),
            ]),
            p('project-description', this.data.short)
          ]),
          div('content-right', [
            div('info-box',[
              div('info-item', [
                ph_icon('calendar'),
                div('info-text',[
                  span('info-label', translations('info.label', 'home')),
                  span('info-value', this.data.date)
                ])
              ]),
              div('info-item', [
                i(`ph ph-${this.data.icon}`),
                div('info-text',[
                  span('info-label', 'Focus'),
                  span('info-value', 
                    span('status-text', this.data.focus)
                    ),
                  ])
                ])
            ])
          ])
        ]),
        div('content-divider'),
          div('action-buttons', [
            a('btn btn-view-project', [
              span('', translations('view.project', 'home')),
              ph_icon('arrow-up-right arrow-icon')
            ], {
              href : `projects.html#${this.data.id}`
            }),
            this.initializeButtonState()
          ])
      ]),
    ], { style: `--accent : ${this.options.categories.find(c => c.id === getPrimaryProjectCategory(this.data))?.customColor ?? 'var(--color-primary)'}`})
  }
}


export class SocialLinksRenderer extends BaseRenderer {
  render(){
    return  Object.values(this.data).map(link =>
       a('btn social-link', i(link.icon)
        , { href: link.href , target : link.target })
    )
  }
}

export class LanguageDropdownRenderer extends BaseRenderer {
  render(){
    return button('btn lang-option',[
        span('', this.data.flag),
        span('', this.data.language),
    ], {
      onClick : (e) => {
        e.stopPropagation();
        emit(e.currentTarget, APP_EVENTS.OPEN_LANGUAGE_SELECTION, { langBtn : e.currentTarget })
      }
    });
  }
}