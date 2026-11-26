module.exports = {
  CATEGORIES: ['technical', 'billing', 'account', 'general'],
  PRIORITIES: ['low', 'medium', 'high', 'urgent'],
  STATUSES: ['open', 'in_progress', 'resolved', 'closed'],
  // Allowed status changes: current -> next
  TRANSITIONS: {
    open: ['in_progress', 'resolved', 'closed'],
    in_progress: ['open', 'resolved', 'closed'],
    resolved: ['open', 'in_progress', 'closed'],
    closed: ['open'],
  },
  EVENTS: {
    TICKET_CREATED: 'ticket.created',
    TICKET_UPDATED: 'ticket.updated',
    TICKET_DELETED: 'ticket.deleted',
    STATUS_CHANGED: 'ticket.status_changed',
    PRIORITY_CHANGED: 'ticket.priority_changed',
    TICKET_RESOLVED: 'ticket.resolved',
    COMMENT_ADDED: 'comment.added',
  },
};
