var $ = require('jquery')
var _ = require('underscore')
var Promise = require('bluebird')
var BaseProvider = require('./baseprovider')
var squel = require('squel')
var CartoFields = require('./carto-fields')
var sqlEndpoint = require('../util/sql-endpoint')

module.exports = BaseProvider.extend({
  initialize: function (models, options) {
    BaseProvider.prototype.initialize.apply(this, arguments)
  },
  fieldsCollection: CartoFields,
  url: function () {
    var filters = this.config.baseFilters.concat(this.getFilters())

    // Use ?table=...&count_only=true (PostgREST) for simple count queries on generic endpoints
    if (this.config.endpoint &&
      !this.config.valueField &&
      !this.config.groupBy &&
      this.config.aggregateFunction &&
      this.config.aggregateFunction.toLowerCase() === 'count' &&
      (!this.config.aggregateField || this.config.aggregateField === '*' || sqlEndpoint.isSimpleIdentifier(this.config.aggregateField)) &&
      sqlEndpoint.isSimpleTableWhere(filters, this.config.search)) {
      var whereParts = _.map(filters, function (filter) {
        return this.parseExpression(filter.field, filter.expression)
      }, this)

      if (this.config.aggregateField && this.config.aggregateField !== '*') {
        whereParts.push(this.config.aggregateField.trim() + ' IS NOT NULL')
      }

      return sqlEndpoint.buildTableUrl(this.config, {
        table: this.config.dataset,
        count_only: 'true',
        where: whereParts.length ? whereParts.join(' and ') : null
      })
    }

    var query = squel.select()
    query.from(this.config.dataset)

    // Aggregate & group by
    if (this.config.valueField || this.config.aggregateFunction || this.config.groupBy) {
      // If valueField specified, use it as the value
      if (this.config.valueField) {
        query.field(this.config.valueField + ' as value')
      // Otherwise use the aggregateFunction / aggregateField as the value
      } else {
        // If group by was specified but no aggregate function, use count by default
        if (!this.config.aggregateFunction) this.config.aggregateFunction = 'count'

        // Aggregation
        query.field(this.config.aggregateFunction + '(' + (this.config.aggregateField || '*') + ') as value')
      }

      // Group by
      if (this.config.groupBy) {
        query.field(this.config.groupBy + ' as label')
          .group(this.config.groupBy)

        // Order by (only if there will be multiple results)
        if (this.config.order) {
          query.order(this.config.order, '')
        } else {
          query.order('value', false)
        }
      }
    } else {
      // Offset
      if (this.config.offset) query.offset(this.config.offset)

      // Order by
      if (this.config.order) {
        query.order(this.config.order, '')
      } else if (!this.config.endpoint) {
        query.order('cartodb_id', '')
      }
    }

    // Where
    if (filters.length) {
      // Parse filter expressions into basic SQL strings and concatenate
      filters = _.map(filters, function (filter) {
        return this.parseExpression(filter.field, filter.expression)
      }, this).join(' and ')
      query.where(filters)
    }

    // Full text search
    // if (this.config.search) query.q(this.config.search)
    if (this.config.search) {
      var fullTextQuery = this.config.dataset + '::text ' +
        "ILIKE '%" + this.config.search + "%'"
      query.where(fullTextQuery)
    }

    // Limit (databridge-api rejects >= 1,000 rows with HTTP 413 on ?sql= queries)
    var limit = this.config.limit
    if (!limit && this.config.endpoint && this.config.groupBy) {
      limit = 999
    }
    if (limit) query.limit(limit)

    return sqlEndpoint.buildUrl(this.config, query.toString())
  },

  exportUrl: function () {
    // Save current value
    var oldLimit = this.config.limit

    // Change value in order to get the URL
    this.config.limit = null // defaults to 5000

    // Get the URL
    var url = this.url()
    if (!this.config.endpoint) {
      url += '&format=csv'
    } else if (this.config.exportFormat) {
      url += '&format=' + encodeURIComponent(this.config.exportFormat)
    }

    // Set the value back
    this.config.limit = oldLimit

    return url
  },

  parse: function (response) {
    return sqlEndpoint.extractRows(response)
  },

  getRecordCount: function () {
    var self = this
    // If recordCount has already been fetched, return it as a promise
    if (this.recordCount) {
      return Promise.resolve(this.recordCount)
    } else {
      // Save current values
      var oldAggregateFunction = this.config.aggregateFunction
      var oldGroupBy = this.config.groupBy

      // Change values in order to get the URL
      this.config.aggregateFunction = 'count'
      this.config.groupBy = null

      // Get the URL
      var url = this.url()

      // Set the values back
      this.config.aggregateFunction = oldAggregateFunction
      this.config.groupBy = oldGroupBy

      // technically returns a $.Deferred but bluebird throws a warning when
      // returning a promise from within DataTables .ajax
      return $.getJSON(url).then(function (response) {
        var rows = sqlEndpoint.extractRows(response)
        self.recordCount = rows.length ? Number(rows[0].value) : 0
        return self.recordCount
      })
    }
  },
  getFields: function () {
    var fields = this.fieldsCache[this.config.dataset]
    // TODO: Is there a better way to detect whether it's been fetched?
    //  (technically it could just have a 0 length after being fetched)
    if (fields.length) {
      return Promise.resolve(fields)
    } else {
      return new Promise(function (resolve, reject) {
        fields.fetch({
          success: resolve,
          error: reject
        })
      })
    }
  },
  enclose: function (val) {
    if (typeof val === 'string' && val != 'true' && val != 'false') { // eslint-disable-line
      return "'" + val.replace("'", "''") + "'"
    } else if (val === null) {
      return 'null'
    } else {
      return val
    }
  }
})
