export const paths = {
  home: {
    getHref: () => '/',
  },
  goals: {
    getHref: () => '/goals',
    detail: {
      getHref: (id: string) => `/goals/${id}`,
    },
  },
  backlog: {
    getHref: () => '/backlog',
  },
  schedule: {
    getHref: () => '/schedule',
  },
  settings: {
    getHref: () => '/settings',
  },
  tasks: {
    new: {
      getHref: (date?: string) => (date ? `/tasks/new?date=${date}` : '/tasks/new'),
    },
    detail: {
      getHref: (id: string) => `/tasks/${id}`,
    },
  },
} as const;
