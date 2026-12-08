export const paths = {
  home: {
    getHref: () => '/',
  },

  auth: {
    me: {
      getHref: () => '/auth/me',
    },
    register: {
      getHref:  () => '/auth/register'
    },
    login: {
      getHref: () => '/auth/login'
    },
    logout: {
      getHref: () => '/auth/logout'
    },
    refresh: {
      getHref: () => '/auth/refresh'
    }
  },

  goal: {
    list: {
      getHref: (page: number, limit: number) => `/goal/list?page=${page}&limit=${limit}`,
    },
    add: {
      getHref: () => '/goal/add'
    },
    detail: {
      getHref: (id: string) => `/goal/${id}`
    }
  },

  task: {
    create: {
      getHref: () => '/task'
    },
    detail: {
      getHref: (id: string) => `/task/${id}`
    },
    steps: {
      getHref: (id: string) => `/task/${id}/steps`,
      one: {
        getHref: (id: string, stepId: string) => `/task/${id}/steps/${stepId}`
      }
    },
    resources: {
      getHref: (id: string) => `/task/${id}/resources`,
      one: {
        getHref: (id: string, resourceId: string) => `/task/${id}/resources/${resourceId}`
      }
    }
  },

  progress: {
    getHref: (start: string, end: string) => `/progress?start=${start}&end=${end}`
  },

  schedule: {
    backlog: {
      getHref: () => '/schedule/backlog',
      workSession: {
        getHref: () => '/schedule/backlog/work_session'
      },
      delete: {
        getHref: (id: string) => `/schedule/backlog/delete/${id}`
      }
    },
    slot: {
      getHref: ()=> '/schedule/slot',
      delete: {
        getHref: (id: string) => `/schedule/slot/delete/${id}`
      }
    },
    scheduled: {
      getHref: ()=> '/schedule/scheduled'
    },
    toConfirm: {
      getHref: () => '/schedule/to-confirm'
    },
    confirm: {
      getHref: (id: string) => `/schedule/slot/${id}/confirm`
    }
  },

  notification: {
    list: {
      getHref: (page: number, limit: number) => `/notification/list?page=${page}&limit=${limit}`
    },
    read: {
      getHref: (id: string) => `/notification/read/${id}`
    },
    readAll: {
      getHref: () => '/notification/read-all'
    },
    stream: {
      getHref: () => '/stream'
    }
  }
} as const;
