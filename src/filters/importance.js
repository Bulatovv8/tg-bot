const pool = require('../db/pool');

/**
 * Checks whether a ClickUp task qualifies as "important"
 * based on rules stored in the important_rules table.
 *
 * @param {Object} task - Full task object from ClickUp API
 * @returns {Promise<boolean>}
 */
async function isImportant(task) {
  const { rows: rules } = await pool.query(
    'SELECT rule_type, rule_value FROM important_rules'
  );

  for (const rule of rules) {
    if (rule.rule_type === 'priority') {
      const priority = task.priority?.priority?.toLowerCase();
      if (priority === rule.rule_value.toLowerCase()) return true;
    }

    if (rule.rule_type === 'tag') {
      const tags = (task.tags || []).map((t) => t.name?.toLowerCase());
      if (tags.includes(rule.rule_value.toLowerCase())) return true;
    }

    if (rule.rule_type === 'custom_field') {
      const fields = task.custom_fields || [];
      const field = fields.find(
        (f) => f.name?.toLowerCase() === rule.rule_value.toLowerCase()
      );
      if (field && (field.value === true || field.value === 'true' || field.value === '1')) {
        return true;
      }
    }
  }

  return false;
}

module.exports = { isImportant };
