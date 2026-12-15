# Architecture Rules

- The other-person profile uses window scrolling so its tabs can remain sticky; Settings uses a viewport-height layout with independently scrolling content to keep navigation stationary; other pages retain the standard MainLayout overflow behavior.
- Keep posting guidelines in PostingRulesContent shared by the page and posting-form dialog so their rules stay identical.
- Administrative pages share AdminLayout and AdminNav for a constrained desktop sidebar/content grid and compact mobile navigation, so spacing stays consistent without changing page permissions or actions.