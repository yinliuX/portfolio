/* Editorial changes grounded in the author-approved brief and preserved reviews. */
uiCopy.reducedMotion = ["Reduce motion", "减少动态"];
uiCopy.fullMotion = ["Restore motion", "恢复动态"];
uiCopy.onTheWall = ["Selected Works", "精选作品"];

const neonRefinement = portfolioData.projects.find(p => p.id === 'neon-strike');
neonRefinement.cover = 'neon-combat.webp';
neonRefinement.coverAlt = ['Actual first-person combat and HUD in the paper-styled facility', '纸质风格设施中的真实第一人称战斗和 HUD'];
neonRefinement.coverCaption = ['Combat inside the paper-styled facility.', '纸雕风设施内的战斗实机画面。'];
neonRefinement.process.unshift(neonRefinement.process.splice(2, 1)[0]);
neonRefinement.gallery.push(['neon-menu.webp', ['NEON STRIKE title menu', 'NEON STRIKE 标题菜单'], ['The class archive can be reached before entering the campaign.', '进入战役前可从菜单查阅职业档案。']]);

const catRefinement = portfolioData.projects.find(p => p.id === 'catcare-plus');
// Keep the genuine two-screen product cover; use a tighter crop in the catalogue.
catRefinement.coverStyle = 'product';
