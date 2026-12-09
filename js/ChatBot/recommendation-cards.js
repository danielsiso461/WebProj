window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  const { t, courseName, number } = SWBOT.i18n;
  SWBOT.chat = SWBOT.chat || {};

  function label(key, value) {
    return `<div>
      <dt class="text-slate-500">${esc(t('recommend.' + key))}</dt>
      <dd class="break-words"><bdi>${esc(value)}</bdi></dd>
    </div>`;
  }

  function requirements(codes) {
    if (codes === null) return t('recommend.unknown');
    return codes.length ? codes.join(', ') : t('recommend.noRequirements');
  }

  SWBOT.chat.RecommendationCards = {
    render(root, items, notes = []) {
      const list = SWBOT.courses.CourseList;
      root.innerHTML = `
        ${notes.map(({ key, params }) => {
          const values = params?.credits === undefined ? params : { ...params, credits: number(params.credits) };
          return `<p class="${cls.muted}">${esc(t(key, values))}</p>`;
        }).join('')}
        ${items.map((item) => {
          const course = SWBOT.api.course(item.code);
          if (!course) return '';
          return `<article class="${cls.card} space-y-2">
            <h3 class="break-words text-sm font-semibold">${esc(courseName(course))} · <bdi>${esc(course.code)}</bdi></h3>
            <dl class="grid grid-cols-2 gap-2 text-xs">
              ${label('credits', item.credits === null ? t('recommend.unknown') : number(item.credits))}
              ${label('semester', item.semester === null ? t('recommend.unknown') : number(item.semester))}
              ${label('type', t(item.elective === null ? 'recommend.unknown' : item.elective ? 'recommend.type.elective' : 'recommend.type.required'))}
              ${label('prerequisites', requirements(item.prerequisites))}
              ${label('corequisites', requirements(item.corequisites))}
              ${item.unmet.length ? label('unmet', item.unmet.join(', ')) : ''}
            </dl>
            ${item.originalRequirements ? `<p class="break-words text-xs">${esc(t('recommend.originalRequirements'))} · <bdi>${esc(item.originalRequirements)}</bdi></p>` : ''}
            <p class="text-xs">${esc(t('recommend.reason'))} · ${esc(t('recommend.reason.' + item.reason))}</p>
            <p class="text-xs">${esc(t('recommend.eligibility'))} · ${esc(t('recommend.eligibility.' + item.eligibility))}</p>
            <p class="text-xs">${esc(t('recommend.availability.unverified'))}</p>
            ${item.workloadUnknown ? `<p class="text-xs">${esc(t('recommend.workloadUnknown'))}</p>` : ''}
            ${item.gradeOnly ? `<p class="text-xs">${esc(t('recommend.gradeOnly'))}</p>` : ''}
            ${item.planned ? `<p class="text-xs">${esc(t('recommend.planned'))}</p>` : ''}
            ${item.sourceUrl ? `<a class="text-sm text-indigo-700 underline" href="${esc(item.sourceUrl)}" target="_blank" rel="noopener noreferrer">${esc(t(item.verificationStatus === 'cached-official' ? 'recommend.source' : 'recommend.sourceCurrent'))}</a>` : ''}
            <div class="flex flex-wrap gap-2">
              <button type="button" class="${cls.btnGhost}" data-recommend-details="${esc(course.code)}">${esc(t('recommend.details'))}</button>
              ${list.selectionActions(course, item)}
            </div>
          </article>`;
        }).join('')}`;
      list.bindSelectionActions(root);
      for (const button of root.querySelectorAll('[data-recommend-details]')) {
        button.onclick = () => list.showDetails(button.dataset.recommendDetails,
          items.find(({ code }) => code === button.dataset.recommendDetails));
      }
    },
  };
})();
