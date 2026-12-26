  return {
    inject: ['slots', 'locale', 'uiSession', 'uiSession.sessionStatus'],
    apply(ctx) {
      ctx.effect(
        () => ctx.locale.register(NS, { zh, en }),
        'fatfish-duty: dictionaries',
      )
      const t = ctx.locale.bind(NS)
      ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
        name: 'conversation.composer.dock',
        id: 'dafeiyu-companionship',
        order: 4,
        locale: NS,
        inject: (sessionId) => ({ t, sessionId }),
      }, FatFishDuty))
    },
  }
