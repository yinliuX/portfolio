for (const frame of document.querySelectorAll("[data-wall]")) {
  const project = portfolioData.projects.find(item => item.id === frame.dataset.wall);
  const tag = frame.querySelector(".object-tag");
  const titles = Array.isArray(project.title) ? project.title : [project.title, project.title];
  tag.dataset.l10n = JSON.stringify(titles);
  if (typeof project.title === "string") tag.lang = "en";
  frame.dataset.l10nLabel = JSON.stringify([`View ${titles[0]}`, `查看${titles[1]}`]);
}
i18n.localize(document.querySelector("[data-scene=room]"));
