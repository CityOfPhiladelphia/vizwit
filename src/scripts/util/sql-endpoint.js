var _ = require('underscore')

exports.buildUrl = function (config, sql) {
  if (config.endpoint) {
    var param = config.queryParam || 'sql'
    var separator = config.endpoint.indexOf('?') === -1 ? '?' : '&'
    return config.endpoint + separator + param + '=' + encodeURIComponent(sql)
  }

  return 'https://' + config.domain +
    '/api/v2/sql?q=' + encodeURIComponent(sql)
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
  return []
}
