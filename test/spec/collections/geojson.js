var test = require('tape')
var sinon = require('sinon')
var GeoJSON = require('../../../src/scripts/collections/geojson')

var sampleData = require('../../fixtures/rectangles.json')

var setup = function () {
  return {
    server: sinon.fakeServer.create(),
    collection: new GeoJSON(null, { boundaries: 'foo' })
  }
}

var tearDown = function () {}

var respond = function (server, data) {
  server.respond([
    200,
    {'Content-Type': 'application/json'},
    JSON.stringify(data)
  ])
}

test('geojson: should request url from boundaries param', function (t) {
  t.plan(1)
  var fixtures = setup()
  fixtures.collection.fetch()
  t.equal(fixtures.server.requests[0].url, 'foo')
  tearDown()
})

test('geojson: should get correct number of features', function (t) {
  t.plan(1)
  var fixtures = setup()
  fixtures.collection.fetch()
  respond(fixtures.server, sampleData)
  t.equal(fixtures.collection.length, 2, 'length is 2')
  tearDown()
})

test('geojson: should output geojson', function (t) {
  t.plan(2)
  var fixtures = setup()
  fixtures.collection.fetch()
  respond(fixtures.server, sampleData)
  var outGeoJSON = fixtures.collection.toGeoJSON()
  t.equal(outGeoJSON.type, 'FeatureCollection', 'should have "type" property with value "FeatureCollection"')
  t.equal(outGeoJSON.features.length, 2, 'should have "features" property with length of 2')
})

test('geojson: should unwrap FeatureCollection nested under data', function (t) {
  t.plan(2)
  var fixtures = setup()
  fixtures.collection.fetch()
  respond(fixtures.server, { data: sampleData })
  t.equal(fixtures.collection.length, 2, 'length is 2')
  var outGeoJSON = fixtures.collection.toGeoJSON()
  t.equal(outGeoJSON.features.length, 2, 'should have "features" property with length of 2')
})

test('geojson: should deduplicate fetches and clone features when boundariesCache is shared', function (t) {
  t.plan(4)
  var server = sinon.fakeServer.create()
  var cache = {}
  var c1 = new GeoJSON(null, { boundaries: 'shared-url', boundariesCache: cache })
  var c2 = new GeoJSON(null, { boundaries: 'shared-url', boundariesCache: cache })

  c1.fetch()
  c2.fetch()
  t.equal(server.requests.length, 1, 'only sends one HTTP request')

  respond(server, { data: sampleData })
  t.equal(c1.length, 2, 'first collection has 2 features')
  t.equal(c2.length, 2, 'second collection has 2 features')

  c1.at(0).get('properties').value = 42
  t.notEqual(c2.at(0).get('properties').value, 42, 'properties are cloned independently')
})
