var fs = require('fs')
var gulp = require('gulp')
var _ = require('underscore')
var browserify = require('browserify')
var babelify = require('babelify')
var watchify = require('watchify')
var source = require('vinyl-source-stream')
var buffer = require('vinyl-buffer')
var mergeStream = require('merge-stream')

var dir = {
  dev: './src/',
  prod: './dist/'
}

function clean (cb) {
  fs.rmSync(dir.prod, { recursive: true, force: true })
  cb()
}

function cname () {
  return gulp.src('CNAME', { allowEmpty: true })
    .pipe(gulp.dest(dir.prod))
}

function html () {
  return gulp.src(dir.dev + '*.html')
    .pipe(gulp.dest(dir.prod))
}

function styles () {
  return gulp.src(dir.dev + 'styles/*.css')
    .pipe(gulp.dest(dir.prod + 'styles/'))
}

function data () {
  return gulp.src(dir.dev + 'data/*.json')
    .pipe(gulp.dest(dir.prod + 'data/'))
}

function buildScripts () {
  return mergeStream(
    scripts(dir.dev + 'scripts/vizwit-loader.js', 'vizwit-loader.js'),
    scripts(dir.dev + 'scripts/vizwit-embed.js', 'vizwit-embed.js'),
    scripts(dir.dev + 'scripts/vizwit-editor.js', 'vizwit-editor.js'),
    scripts(dir.dev + 'scripts/vizwit-onpage.js', 'vizwit-onpage.js')
  )
}

function watchScripts () {
  return mergeStream(
    scripts(dir.dev + 'scripts/vizwit-loader.js', 'vizwit-loader.js', true),
    scripts(dir.dev + 'scripts/vizwit-embed.js', 'vizwit-embed.js', true),
    scripts(dir.dev + 'scripts/vizwit-editor.js', 'vizwit-editor.js', true),
    scripts(dir.dev + 'scripts/vizwit-onpage.js', 'vizwit-onpage.js', true)
  )
}

function watchFiles () {
  gulp.watch(dir.dev + 'styles/*.css', styles)
  gulp.watch(dir.dev + '*.html', html)
}

gulp.task('clean', clean)
gulp.task('cname', cname)
gulp.task('html', html)
gulp.task('styles', styles)
gulp.task('data', data)
gulp.task('scripts', buildScripts)
gulp.task('scripts-watch', watchScripts)

gulp.task('build', gulp.series(clean, gulp.parallel(buildScripts, styles, data, html, cname)))
gulp.task('watch', gulp.series(clean, gulp.parallel(watchScripts, styles, data, html, cname, watchFiles)))

/**
* Build scripts and optionally watch for changes
*/
function scripts (src, dest, watch) {
  var bundleOpts = _.extend({}, watchify.args)
  if (watch) bundleOpts.debug = true

  var bundle = browserify(src, bundleOpts)
  bundle.transform(babelify)

  if (watch) {
    bundle = watchify(bundle)

    bundle.on('update', function () { compileBundle(bundle, dest, true) }) // when a dependency changes, recompile
    bundle.on('log', console.log) // output build logs to terminal
  } else {
    bundle.transform({ global: true }, 'uglifyify')
  }

  return compileBundle(bundle, dest, watch)
}

/**
* Compile a browserify bundle (used by multiple tasks)
*/
function compileBundle (bundle, dest, watch) {
  var stream = bundle.bundle()
  if (watch) {
    stream = stream.on('error', function (err) {
      console.error('Browserify Error:', err.message)
      this.emit('end')
    })
  }
  return stream
    .pipe(source(dest))
    .pipe(buffer())
    .pipe(gulp.dest(dir.prod + 'scripts/'))
}
