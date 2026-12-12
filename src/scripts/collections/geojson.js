var $ = require('jquery')
var Backbone = require('backbone')

module.exports = Backbone.Collection.extend({
  initialize: function (models, options) {
    this.options = options || {}
    this.url = options.boundaries || this.url || null
    this.label = options.boundariesLabel || 'objectid'
    this.idAttribute = options.boundariesId || 'objectid'
    this.boundariesCache = options.boundariesCache || null
  },
  fetch: function (options) {
    if (!this.boundariesCache || !this.url) {
      return Backbone.Collection.prototype.fetch.apply(this, arguments)
    }

    var self = this
    var opts = options || {}
    if (!this.boundariesCache[this.url]) {
      this.boundariesCache[this.url] = $.getJSON(this.url)
    }

    return this.boundariesCache[this.url].then(function (response) {
      var features = self.parse(response, opts) || []
      var cloned = JSON.parse(JSON.stringify(features))
      self.set(cloned, opts)
      if (opts.success) opts.success(self, response, opts)
      self.trigger('sync', self, response, opts)
      return self
    }, function (err) {
      if (opts.error) opts.error(self, err, opts)
      self.trigger('error', self, err, opts)
    })
  },
  parse: function (response, options) {
    if (response && response.data && response.data.features) {
      return response.data.features
    }
    return response.features
  },
  toGeoJSON: function () {
    return {
      type: 'FeatureCollection',
      features: this.toJSON()
    }
  }
})
