var Backbone = require('backbone')
var BaseFields = require('./basefields')
var sqlEndpoint = require('../util/sql-endpoint')

var model = Backbone.Model.extend({
  idAttribute: 'data'
})

module.exports = BaseFields.extend({
  typeMap: {
    number: 'num',
    geometry: 'string',
    default: 'string'
  },
  model: model,
  initialize: function (models, options) {
    this.config = options || {}
  },
  url: function () {
    if (this.config.endpoint) {
      return sqlEndpoint.buildTableUrl(this.config, {
        table: this.config.dataset,
        limit: 1
      })
    }
    var sql = 'SELECT * FROM ' + this.config.dataset + ' LIMIT 0'
    return sqlEndpoint.buildUrl(this.config, sql)
  },
  parse: function (response) {
    var fields = []

    if (response && response.fields) {
      for (var key in response.fields) {
        fields.push({
          data: key,
          title: key,
          type: response.fields[key].type,
          defaultContent: ''
        })
      }
      return fields
    }

    var rows = sqlEndpoint.extractRows(response)
    if (rows.length) {
      var sample = rows[0]
      for (var col in sample) {
        fields.push({
          data: col,
          title: col,
          type: typeof sample[col] === 'number' ? 'number' : 'string',
          defaultContent: ''
        })
      }
    }

    return fields
  }
})
