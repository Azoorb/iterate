// Checks a video scenario against demo.schema.json and returns the list of errors.
// Only supports the JSON Schema keywords used in that file, to avoid a dependency.
const schema = require('./demo.schema.json');

const typeOf = (value) => (Array.isArray(value) ? 'array' : value === null ? 'null' : typeof value);

function check(value, rule, at) {
  if (rule.$ref) return check(value, schema.definitions[rule.$ref.split('/').pop()], at);
  if (rule.oneOf) {
    const options = rule.oneOf.map(({ $ref }) => $ref.split('/').pop());
    if (!options.includes(value?.action)) return [`${at}.action must be one of: ${options.join(', ')}`];
    return check(value, schema.definitions[value.action], at);
  }
  if (rule.type && typeOf(value) !== rule.type) return [`${at} must be of type ${rule.type}`];
  if (rule.enum && !rule.enum.includes(value)) return [`${at} must be one of: ${rule.enum.join(', ')}`];
  if (rule.pattern && !new RegExp(rule.pattern).test(value)) return [`${at} is not valid: ${value}`];
  if (value < rule.minimum) return [`${at} must be at least ${rule.minimum}`];
  if (value <= rule.exclusiveMinimum) return [`${at} must be more than ${rule.exclusiveMinimum}`];
  if (value > rule.maximum) return [`${at} must be at most ${rule.maximum}`];
  if (rule.type === 'array') {
    if (value.length < rule.minItems) return [`${at} must not be empty`];
    return value.flatMap((item, i) => check(item, rule.items, `${at}[${i}]`));
  }
  if (!rule.properties) return [];
  return [
    ...(rule.required ?? []).filter((name) => !Object.hasOwn(value, name)).map((name) => `${at}.${name} is missing`),
    ...Object.keys(value).flatMap((name) => (
      Object.hasOwn(rule.properties, name) ? check(value[name], rule.properties[name], `${at}.${name}`)
        : [`${at}.${name} is unknown`])),
  ];
}

module.exports = (demo) => check(demo, schema, 'scenario');
