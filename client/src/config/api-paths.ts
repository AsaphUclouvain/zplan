export const paths = {
  home: {
    getHref: () => '/',
  },

  auth: {
    me: {
      getHref: () => 'auth/me',
    },
    register: {
      getHref:  () => '/auth/register'
    },
    login: {
      getHref: () => '/auth/login'
    },
    logout: {
      getHref: () => '/auth/logout'
    }
  },

  goal: {
    list: {
      getHref: (page: number, limit: number) => `/goal/list?page=${page}&limit=${limit}`,
    },
    add: {
      getHref: () => '/goal/add'
    }
  },

  schedule: {
    backlog: {
      getHref: () => '/schedule/backlog'
    },
    slot: {
      getHref: ()=> '/schedule/slot',
      delete: {
        getHref: (id: string) => `/schedule/slot/delete/${id}`
      }
    },
    scheduled: {
      getHref: ()=> '/schedule/scheduled'
    }
  }
} as const;