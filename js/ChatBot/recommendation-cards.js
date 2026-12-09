window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  const { t, courseName, number } = SWBOT.i18n;
  SWBOT.chat = SWBOT.chat || {};

  function label(key, value) {
    return `<div>
      <dt>${esc(t('recommend.' + key))}</dt>
      <dd><bdi>${esc(value)}</bdi></dd>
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
          return `<p class="chat-message-note">${esc(t(key, values))}</p>`;
        }).join('')}
        ${items.map((item) => {
          const course = SWBOT.api.course(item.code);
          if (!course) return '';
          return `<article class="chat-recommendation">
            <header class="chat-recommendation-heading">
              <h3><bdi>${esc(courseName(course))}</bdi></h3>
              <bdi class="chat-course-code">${esc(course.code)}</bdi>
            </header>
            <dl class="chat-recommendation-facts">
              ${label('credits', item.credits === null ? t('recommend.unknown') : number(item.credits))}
              ${label('semester', item.semester === null ? t('recommend.unknown') : number(item.semester))}
              ${label('type', t(item.elective === null ? 'recommend.unknown' : item.elective ? 'recommend.type.elective' : 'recommend.type.required'))}
              ${label('prerequisites', requirements(item.prerequisites))}
              ${label('corequisites', requirements(item.corequisites))}
              ${item.unmet.length ? label('unmet', item.unmet.join(', ')) : ''}
            </dl>
            <div class="chat-recommendation-notes">
              ${item.originalRequirements ? `<p><strong>${esc(t('recommend.originalRequirements'))}</strong> · <bdi>${esc(item.originalRequirements)}</bdi></p>` : ''}
              <p><strong>${esc(t('recommend.reason'))}</strong> · ${esc(t('recommend.reason.' + item.reason))}</p>
              <p><strong>${esc(t('recommend.eligibility'))}</strong> · ${esc(t('recommend.eligibility.' + item.eligibility))}</p>
              <p>${esc(t('recommend.availability.unverified'))}</p>
              ${item.workloadUnknown ? `<p>${esc(t('recommend.workloadUnknown'))}</p>` : ''}
              ${item.gradeOnly ? `<p>${esc(t('recommend.gradeOnly'))}</p>` : ''}
              ${item.planned ? `<p>${esc(t('recommend.planned'))}</p>` : ''}
            </div>
            ${item.sourceUrl ? `<a class="chat-source-link" href="${esc(item.sourceUrl)}" target="_blank" rel="noopener noreferrer">${esc(t(item.verificationStatus === 'cached-official' ? 'recommend.source' : 'recommend.sourceCurrent'))}</a>` : ''}
            <div class="chat-recommendation-actions">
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
