var _ = require('underscore')

var SIMPLE_IDENTIFIER = /^[a-zA-Z_][a-zA-Z0-9_]*$/
var SIMPLE_OPERATORS = ['=', '!=', '<>', '>', '>=', '<', '<=', 'is', 'is not', 'and', 'or']

function isSimpleIdentifier (str) {
  return typeof str === 'string' && SIMPLE_IDENTIFIER.test(str.trim())
}

function isSimpleExpression (expression) {
  if (!expression || typeof expression.type !== 'string') return false
  var type = expression.type.toLowerCase()
  if (!_.contains(SIMPLE_OPERATORS, type)) return false
  if (type === 'and' || type === 'or') {
    return _.isArray(expression.value) &&
      expression.value.length === 2 &&
      isSimpleExpression(expression.value[0]) &&
      isSimpleExpression(expression.value[1])
  }
  return true
}

exports.isSimpleIdentifier = isSimpleIdentifier

exports.isSimpleTableWhere = function (filters, search) {
  if (search) return false
  return _.every(filters || [], function (filter) {
    return isSimpleIdentifier(filter.field) && isSimpleExpression(filter.expression)
  })
}

exports.buildUrl = function (config, sql) {
  if (config.endpoint) {
    var param = config.queryParam || 'sql'
    var separator = config.endpoint.indexOf('?') === -1 ? '?' : '&'
    return config.endpoint + separator + param + '=' + encodeURIComponent(sql)
  }

  return 'https://' + config.domain +
    '/api/v2/sql?q=' + encodeURIComponent(sql)
}

exports.buildTableUrl = function (config, params) {
  var separator = config.endpoint.indexOf('?') === -1 ? '?' : '&'
  var parts = []
  for (var key in params) {
    if (params[key] !== undefined && params[key] !== null && params[key] !== '') {
      parts.push(encodeURIComponent(key) + '=' + encodeURIComponent(params[key]))
    }
  }
  return config.endpoint + separator + parts.join('&')
}

exports.extractRows = function (response) {
  if (!response) return []
  if (_.isArray(response.rows)) return response.rows
  if (response.data && _.isArray(response.data.features)) {
    return _.map(response.data.features, function (feature) {
      return feature && feature.properties ? feature.properties : feature
    })
  }
  if (_.isArray(response.features)) {
    return _.map(response.features, function (feature) {
      return feature && feature.properties ? feature.properties : feature
    })
  }
  if (_.isArray(response.data)) return response.data
  if (_.isArray(response)) return response
  if (response.meta && typeof response.meta.records_total === 'number') {
    return [{ value: response.meta.records_total }]
  }
  return []
}
