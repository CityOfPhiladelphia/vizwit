var test = require('tape')
var sqlEndpoint = require('../../../src/scripts/util/sql-endpoint')
var Carto = require('../../../src/scripts/collections/carto')
var CartoFields = require('../../../src/scripts/collections/carto-fields')

test('sql-endpoint: builds URL for generic endpoint', function (t) {
  t.plan(3)
  var url = sqlEndpoint.buildUrl({
    endpoint: 'https://api-prod.phila.gov/databridge-api/v1/get'
  }, 'SELECT * FROM public_cases_fc')
  t.equal(url, 'https://api-prod.phila.gov/databridge-api/v1/get?sql=SELECT%20*%20FROM%20public_cases_fc')

  var customParamUrl = sqlEndpoint.buildUrl({
    endpoint: 'https://example.com/query?foo=bar',
    queryParam: 'q'
  }, 'SELECT 1')
  t.equal(customParamUrl, 'https://example.com/query?foo=bar&q=SELECT%201')

  var cartoUrl = sqlEndpoint.buildUrl({
    domain: 'phl.carto.com'
  }, 'SELECT 1')
  t.equal(cartoUrl, 'https://phl.carto.com/api/v2/sql?q=SELECT%201')
})

test('sql-endpoint: extracts rows from wrapped GeoJSON and Carto responses', function (t) {
  t.plan(3)
  var wrapped = {
    data: {
      type: 'FeatureCollection',
      features: [
        { type: 'Feature', properties: { value: 10, label: 'Open' } },
        { type: 'Feature', properties: { value: 20, label: 'Closed' } }
      ]
    }
  }
  t.deepEqual(sqlEndpoint.extractRows(wrapped), [
    { value: 10, label: 'Open' },
    { value: 20, label: 'Closed' }
  ])

  var carto = { rows: [{ value: 5, label: 'A' }] }
  t.deepEqual(sqlEndpoint.extractRows(carto), [{ value: 5, label: 'A' }])

  var geojson = {
    type: 'FeatureCollection',
    features: [{ type: 'Feature', properties: { code: '19120' } }]
  }
  t.deepEqual(sqlEndpoint.extractRows(geojson), [{ code: '19120' }])
})

test('sql-endpoint: CartoFields uses LIMIT 1 and infers fields from sample row', function (t) {
  t.plan(2)
  var fields = new CartoFields(null, {
    endpoint: 'https://api-prod.phila.gov/databridge-api/v1/get',
    dataset: 'public_cases_fc'
  })
  t.equal(
    fields.url(),
    'https://api-prod.phila.gov/databridge-api/v1/get?sql=SELECT%20*%20FROM%20public_cases_fc%20LIMIT%201'
  )

  var parsed = fields.parse({
    data: {
      type: 'FeatureCollection',
      features: [
        { type: 'Feature', properties: { objectid: 1, status: 'Open' } }
      ]
    }
  })
  t.deepEqual(parsed, [
    { data: 'objectid', title: 'objectid', type: 'number', defaultContent: '' },
    { data: 'status', title: 'status', type: 'string', defaultContent: '' }
  ])
})

test('sql-endpoint: Carto collection omits default cartodb_id order for generic endpoint', function (t) {
  t.plan(1)
  var collection = new Carto(null, {
    config: {
      endpoint: 'https://api-prod.phila.gov/databridge-api/v1/get',
      dataset: 'public_cases_fc'
    }
  })
  t.equal(
    collection.url(),
    'https://api-prod.phila.gov/databridge-api/v1/get?sql=SELECT%20*%20FROM%20public_cases_fc'
  )
})
