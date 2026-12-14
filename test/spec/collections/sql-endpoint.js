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

test('sql-endpoint: extracts rows from wrapped GeoJSON, Carto, and count_only responses', function (t) {
  t.plan(4)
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

  var countOnly = { meta: { records_total: 6035176 } }
  t.deepEqual(sqlEndpoint.extractRows(countOnly), [{ value: 6035176 }])
})

test('sql-endpoint: CartoFields uses table&limit=1 and infers fields from sample row', function (t) {
  t.plan(2)
  var fields = new CartoFields(null, {
    endpoint: 'https://api-prod.phila.gov/databridge-api/v1/get',
    dataset: 'public_cases_fc'
  })
  t.equal(
    fields.url(),
    'https://api-prod.phila.gov/databridge-api/v1/get?table=public_cases_fc&limit=1'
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

test('sql-endpoint: Carto collection uses table&count_only=true for simple count queries', function (t) {
  t.plan(5)

  // Simple count(*) without filters
  var countAll = new Carto(null, {
    config: {
      endpoint: 'https://api-prod.phila.gov/databridge-api/v1/get',
      dataset: 'public_cases_fc',
      aggregateFunction: 'count'
    }
  })
  t.equal(
    countAll.url(),
    'https://api-prod.phila.gov/databridge-api/v1/get?table=public_cases_fc&count_only=true'
  )

  // Count of specific column with simple filter
  var countFieldFiltered = new Carto(null, {
    config: {
      endpoint: 'https://api-prod.phila.gov/databridge-api/v1/get',
      dataset: 'public_cases_fc',
      aggregateFunction: 'count',
      aggregateField: 'service_name'
    }
  })
  countFieldFiltered.setFilter({
    field: 'status',
    expression: { type: '=', value: 'Open' }
  })
  t.equal(
    countFieldFiltered.url(),
    "https://api-prod.phila.gov/databridge-api/v1/get?table=public_cases_fc&count_only=true&where=status%20%3D%20'Open'%20and%20service_name%20IS%20NOT%20NULL"
  )

  // Complex SQL filter expression falls back to ?sql=
  var complexFilter = new Carto(null, {
    config: {
      endpoint: 'https://api-prod.phila.gov/databridge-api/v1/get',
      dataset: 'public_cases_fc',
      aggregateFunction: 'count'
    }
  })
  complexFilter.setFilter({
    field: "CASE WHEN service_name = 'Information Request' THEN 'Information Request' ELSE 'Service Request' END",
    expression: { type: '=', value: 'Service Request' }
  })
  t.ok(complexFilter.url().indexOf('?sql=') !== -1, 'falls back to ?sql= for CASE WHEN filters')

  // GROUP BY query stays on ?sql= and defaults to LIMIT 999 on generic endpoints
  var grouped = new Carto(null, {
    config: {
      endpoint: 'https://api-prod.phila.gov/databridge-api/v1/get',
      dataset: 'public_cases_fc',
      groupBy: 'status'
    }
  })
  t.ok(grouped.url().indexOf('?sql=') !== -1, 'uses ?sql= for GROUP BY queries')
  t.ok(grouped.url().indexOf('LIMIT%20999') !== -1, 'defaults to LIMIT 999 for GROUP BY on generic endpoints')
})

test('sql-endpoint: Carto collection uses table&fields for pre-aggregated labelField+valueField charts', function (t) {
  t.plan(4)
  var collection = new Carto(null, {
    config: {
      endpoint: 'https://api-prod.phila.gov/databridge-api/v1/get',
      dataset: 'child_blood_lead_levels_by_zip',
      labelField: 'zip_code',
      valueField: 'perc_5plus'
    }
  })

  t.equal(collection.getTriggerField(), 'zip_code')
  t.equal(
    collection.url(),
    'https://api-prod.phila.gov/databridge-api/v1/get?table=child_blood_lead_levels_by_zip&fields=zip_code%2Cperc_5plus'
  )

  var parsed = collection.parse({
    data: {
      type: 'FeatureCollection',
      features: [
        { type: 'Feature', properties: { zip_code: '19102', perc_5plus: 2.1 } },
        { type: 'Feature', properties: { zip_code: '19120', perc_5plus: 8.5 } }
      ]
    }
  })
  t.deepEqual(parsed, [
    { label: '19120', value: 8.5 },
    { label: '19102', value: 2.1 }
  ])

  collection.setFilter({
    field: 'zip_code',
    expression: { type: '=', value: '19120' }
  })
  t.equal(
    collection.url(),
    "https://api-prod.phila.gov/databridge-api/v1/get?table=child_blood_lead_levels_by_zip&fields=zip_code%2Cperc_5plus&where=zip_code%20%3D%20'19120'"
  )
})
