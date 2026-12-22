package com.fictionalmap

import android.content.Context
import android.graphics.Canvas
import android.graphics.DashPathEffect
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.view.Choreographer
import android.os.SystemClock
import android.view.MotionEvent
import android.view.View
import com.facebook.react.bridge.LifecycleEventListener
import com.facebook.react.common.LifecycleState
import com.facebook.react.bridge.ReactContext
import com.facebook.react.uimanager.UIManagerHelper
import org.json.JSONArray
import org.json.JSONObject
import kotlin.math.max
import kotlin.math.floor

/** Cached geometry, native frame callbacks, no bitmaps or network. */
class FictionalMapView(context: Context) : View(context), LifecycleEventListener {
  private data class Label(val x: Float, val y: Float, val text: String)
  private data class Geometry(
    val water: Path, val buildings: Path, val parks: Path,
    val roads: Path, val major: Path, val bridges: Path, val route: Path,
    val highway: Path, val highwayLanes: Path, val highwayWidth: Float,
    val rings: Path, val islands: Path, val trees: Path, val paths: Path,
    val labels: List<Label>, val startX: Float, val startY: Float,
    val endX: Float, val endY: Float, val hasRoute: Boolean
  )
  private data class Tile(val x: Int, val y: Int, val geometry: Geometry)
  private var geometry: Geometry? = null
  private var worldKey = ""
  private var worldMode = false
  private var visibleTiles: List<Tile> = emptyList()
  private val tileCache = LinkedHashMap<String, Geometry>(32, 0.75f, true)
  private var activeTileX = 0
  private var activeTileY = 0
  private var requestedTileX = 0
  private var requestedTileY = 0
  private var cameraX = 512.0
  private var cameraY = 512.0
  private var pointerId = -1
  private var lastTouchX = 0f
  private var lastTouchY = 0f
  private var dragged = false
  private var lastFrame = 0L
  private var resumeAt = 0L
  private var frameScheduled = false
  private var hostActive = false
  var autoPanSpeed = 0.0
    set(value) { field = if (value.isFinite()) value.coerceAtLeast(0.0) else 0.0; updateAnimation() }
  var autoPanX = 0.0
    set(value) { field = if (value.isFinite()) value else 0.0; updateAnimation() }
  var autoPanY = 0.0
    set(value) { field = if (value.isFinite()) value else 0.0; updateAnimation() }
  private val frameCallback = Choreographer.FrameCallback { time ->
    frameScheduled = false
    if (lastFrame != 0L && pointerId == -1 && SystemClock.uptimeMillis() >= resumeAt) {
      val dt = ((time - lastFrame) / 1e9).coerceIn(0.0, 0.05)
      val distance = autoPanSpeed * resources.displayMetrics.density * dt
      moveCamera((-autoPanX * distance).toFloat(), (-autoPanY * distance).toFloat())
    }
    lastFrame = time
    updateAnimation()
  }
  private fun updateAnimation() {
    val running = isAttachedToWindow && isShown && hostActive && windowVisibility == VISIBLE && hasWindowFocus() &&
      worldMode && autoPanSpeed > 0 && (autoPanX != 0.0 || autoPanY != 0.0)
    if (running && !frameScheduled) {
      frameScheduled = true
      Choreographer.getInstance().postFrameCallback(frameCallback)
    } else if (!running) {
      Choreographer.getInstance().removeFrameCallback(frameCallback)
      frameScheduled = false; lastFrame = 0L
    }
  }
  override fun onHostResume() { hostActive = true; updateAnimation() }
  override fun onHostPause() { hostActive = false; updateAnimation() }
  override fun onHostDestroy() { hostActive = false; updateAnimation() }
  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    (context as? ReactContext)?.let {
      hostActive = it.lifecycleState == LifecycleState.RESUMED
      it.addLifecycleEventListener(this)
    }
    updateAnimation()
  }
  override fun onDetachedFromWindow() {
    (context as? ReactContext)?.removeLifecycleEventListener(this)
    hostActive = false
    Choreographer.getInstance().removeFrameCallback(frameCallback)
    frameScheduled = false; lastFrame = 0L
    super.onDetachedFromWindow()
  }
  override fun onWindowFocusChanged(hasWindowFocus: Boolean) {
    super.onWindowFocusChanged(hasWindowFocus); updateAnimation()
  }
  override fun onVisibilityChanged(changedView: View, visibility: Int) {
    super.onVisibilityChanged(changedView, visibility)
    if (isAttachedToWindow) updateAnimation()
  }
  override fun onWindowVisibilityChanged(visibility: Int) {
    super.onWindowVisibilityChanged(visibility)
    // View's constructor can invoke this before Kotlin fields initialize.
    if (isAttachedToWindow) updateAnimation()
  }
  var interactive = false
    set(value) {
      field = value
      if (!value) { pointerId = -1; parent?.requestDisallowInterceptTouchEvent(false) }
    }
  private var colors = intArrayOf(Color.rgb(243, 241, 235), Color.rgb(226, 223, 214),
    Color.rgb(200, 221, 184), Color.rgb(172, 214, 228), Color.rgb(218, 213, 202),
    Color.WHITE, Color.rgb(249, 229, 175), Color.rgb(82, 105, 78), Color.rgb(55, 122, 245), Color.rgb(137, 150, 157), Color.WHITE, Color.rgb(233, 207, 141))
  private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    strokeCap = Paint.Cap.ROUND
    strokeJoin = Paint.Join.ROUND
  }
  private val laneDashes = DashPathEffect(floatArrayOf(12f, 10f), 0f)
  var showLabels = true
    set(value) { field = value; invalidate() }
  var showRoute = false
    set(value) { field = value; invalidate() }

  init { importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_NO }

  fun setPalette(value: String?) {
    if (value == null) return
    try {
      val json = JSONObject(value)
      val keys = arrayOf("land", "building", "park", "water", "roadCasing", "road", "arterial", "label", "route", "highway", "highwayMarking", "highwayMedian")
      colors = IntArray(keys.size) { Color.parseColor(json.getString(keys[it])) }
      invalidate()
    } catch (_: Exception) { /* Keep the last valid palette. */ }
  }

  private fun rectangles(array: JSONArray): Path = Path().apply {
    for (i in 0 until array.length()) {
      val r = array.getJSONObject(i)
      val x = r.getDouble("x").toFloat()
      val y = r.getDouble("y").toFloat()
      addRoundRect(x, y, x + r.getDouble("w").toFloat(), y + r.getDouble("h").toFloat(), 3f, 3f, Path.Direction.CW)
    }
  }

  private fun polyline(points: JSONArray, offset: Float = 0f, horizontal: Boolean = false): Path = Path().apply {
    for (i in 0 until points.length()) {
      val point = points.getJSONArray(i)
      val x = point.getDouble(0).toFloat() + if (horizontal) 0f else offset
      val y = point.getDouble(1).toFloat() + if (horizontal) offset else 0f
      if (i == 0) moveTo(x, y) else lineTo(x, y)
    }
  }

  private fun parseGeometry(json: JSONObject): Geometry {
      require(json.getInt("version") == 2 && json.getInt("size") == 1024)
      val nodes = json.getJSONArray("nodes")
      fun x(id: Int) = nodes.getJSONArray(id).getDouble(0).toFloat()
      fun y(id: Int) = nodes.getJSONArray(id).getDouble(1).toFloat()
      val river = json.getJSONArray("river")
      val halfWidth = json.getDouble("riverWidth").toFloat() / 2
      val water = Path().apply {
        for (i in 0 until river.length()) {
          val p = river.getJSONArray(i)
          if (i == 0) moveTo(p.getDouble(0).toFloat() - halfWidth, p.getDouble(1).toFloat())
          else lineTo(p.getDouble(0).toFloat() - halfWidth, p.getDouble(1).toFloat())
        }
        for (i in river.length() - 1 downTo 0) {
          val p = river.getJSONArray(i)
          lineTo(p.getDouble(0).toFloat() + halfWidth, p.getDouble(1).toFloat())
        }
        close()
      }
      val highwayPoints = json.getJSONArray("highway")
      val highwayWidth = json.getDouble("highwayWidth").toFloat()
      val highway = polyline(highwayPoints)
      val horizontal = json.optString("highwayOrientation") == "horizontal"
      val highwayLanes = Path().apply {
        addPath(polyline(highwayPoints, -highwayWidth / 4, horizontal))
        addPath(polyline(highwayPoints, highwayWidth / 4, horizontal))
      }
      val roads = Path(); val major = Path(); val bridges = Path()
      val rings = Path(); val islands = Path()
      val radii = HashMap<Int, Float>()
      val roundabouts = json.optJSONArray("roundabouts") ?: JSONArray()
      for (i in 0 until roundabouts.length()) {
        val ring = roundabouts.getJSONObject(i)
        val node = ring.getInt("node"); val radius = ring.getDouble("radius").toFloat()
        radii[node] = radius
        rings.addCircle(x(node), y(node), radius, Path.Direction.CW)
        islands.addCircle(x(node), y(node), radius - 7, Path.Direction.CW)
      }
      val trees = Path()
      val treeArray = json.optJSONArray("trees") ?: JSONArray()
      for (i in 0 until treeArray.length()) {
        val tree = treeArray.getJSONArray(i)
        trees.addCircle(tree.getDouble(0).toFloat(), tree.getDouble(1).toFloat(), tree.getDouble(2).toFloat(), Path.Direction.CW)
      }
      val paths = Path()
      val pathArray = json.optJSONArray("paths") ?: JSONArray()
      for (i in 0 until pathArray.length()) paths.addPath(polyline(pathArray.getJSONArray(i)))
      val edges = json.getJSONArray("roads")
      for (i in 0 until edges.length()) {
        val edge = edges.getJSONObject(i)
        val a = edge.getInt("a"); val b = edge.getInt("b")
        val path = if (edge.getBoolean("major")) major else roads
        val dx = x(b) - x(a); val dy = y(b) - y(a)
        val length = kotlin.math.hypot(dx, dy)
        val start = (radii[a] ?: 0f) / length; val end = (radii[b] ?: 0f) / length
        path.moveTo(x(a) + dx * start, y(a) + dy * start)
        path.lineTo(x(b) - dx * end, y(b) - dy * end)
        if (edge.getBoolean("bridge")) {
          bridges.moveTo(x(a), y(a)); bridges.lineTo(x(b), y(b))
        }
      }
      val ids = json.getJSONArray("route")
      val routeLine = json.optJSONArray("routeLine")
      val route = routeLine?.let { polyline(it) } ?: Path().apply {
        for (i in 0 until ids.length()) {
          val id = ids.getInt(i)
          if (i == 0) moveTo(x(id), y(id)) else lineTo(x(id), y(id))
        }
      }
      val labelArray = json.getJSONArray("labels")
      val labels = List(labelArray.length()) { i ->
        val l = labelArray.getJSONObject(i)
        Label(l.getDouble("x").toFloat(), l.getDouble("y").toFloat(), l.getString("text"))
      }
      val start = if (ids.length() > 0) ids.getInt(0) else 0
      val end = if (ids.length() > 0) ids.getInt(ids.length() - 1) else 0
      return Geometry(water, rectangles(json.getJSONArray("buildings")), rectangles(json.getJSONArray("parks")),
        roads, major, bridges, route, highway, highwayLanes, highwayWidth, rings, islands, trees, paths, labels,
        routeLine?.optJSONArray(0)?.optDouble(0)?.toFloat() ?: x(start),
        routeLine?.optJSONArray(0)?.optDouble(1)?.toFloat() ?: y(start),
        routeLine?.optJSONArray(routeLine.length() - 1)?.optDouble(0)?.toFloat() ?: x(end),
        routeLine?.optJSONArray(routeLine.length() - 1)?.optDouble(1)?.toFloat() ?: y(end), ids.length() > 1)
  }

  fun setScene(value: String?) {
    if (value == null || value.length > 2_000_000) {
      geometry = null; visibleTiles = emptyList(); tileCache.clear(); worldMode = false; worldKey = ""
      updateAnimation(); invalidate(); return
    }
    try {
      val json = JSONObject(value)
      if (json.getInt("version") == 3) {
        val key = json.getString("worldKey")
        val tx = json.getInt("tileX"); val ty = json.getInt("tileY")
        require(kotlin.math.abs(tx.toLong()) < 1_000_000 && kotlin.math.abs(ty.toLong()) < 1_000_000)
        val reset = !worldMode || key != worldKey
        if (reset) tileCache.clear()
        val array = json.getJSONArray("tiles")
        require(array.length() == 9)
        val next = ArrayList<Tile>(9)
        val seen = HashSet<String>()
        for (i in 0 until array.length()) {
          val tile = array.getJSONObject(i)
          val x = tile.getInt("x"); val y = tile.getInt("y")
          require(kotlin.math.abs(x.toLong() - tx) <= 1 && kotlin.math.abs(y.toLong() - ty) <= 1)
          val id = "$x,$y"
          require(seen.add(id))
          val g = tileCache[id] ?: parseGeometry(tile.getJSONObject("scene")).also { tileCache[id] = it }
          next.add(Tile(x, y, g))
        }
        while (tileCache.size > 25) { val iterator = tileCache.entries.iterator(); iterator.next(); iterator.remove() }
        visibleTiles = next; geometry = null; worldKey = key; worldMode = true
        activeTileX = tx; activeTileY = ty
        if (reset) {
          cameraX = 512.0; cameraY = 512.0; requestedTileX = 0; requestedTileY = 0
          pointerId = -1
        }
      } else {
        geometry = parseGeometry(json); worldMode = false; worldKey = ""
        visibleTiles = emptyList(); tileCache.clear()
      }
    } catch (_: Exception) { /* Keep the last valid window if a packet is rejected. */ }
    updateAnimation()
    invalidate()
  }

  private fun mapScale(): Float = max(width / 1024f, height / 1024f)

  private fun moveCamera(dx: Float, dy: Float) {
    val scale = mapScale()
    if (scale <= 0f || !worldMode || visibleTiles.isEmpty()) return
    val halfW = width / (2.0 * scale)
    val halfH = height / (2.0 * scale)
    // Stay within prepared geometry while the neighboring window is generated.
    val limit = 999_999 * 1024.0
    cameraX = (cameraX - dx / scale).coerceIn((activeTileX - 1) * 1024.0 + halfW,
      (activeTileX + 2) * 1024.0 - halfW).coerceIn(-limit, limit)
    cameraY = (cameraY - dy / scale).coerceIn((activeTileY - 1) * 1024.0 + halfH,
      (activeTileY + 2) * 1024.0 - halfH).coerceIn(-limit, limit)
    val x = floor(cameraX / 1024).toInt(); val y = floor(cameraY / 1024).toInt()
    if (x != requestedTileX || y != requestedTileY) {
      requestedTileX = x; requestedTileY = y
      val reactContext = context as? ReactContext
      if (reactContext != null) UIManagerHelper.getEventDispatcher(reactContext)?.dispatchEvent(
        ViewportRequestEvent(UIManagerHelper.getSurfaceId(reactContext), id, worldKey, x, y))
    }
    invalidate()
  }

  override fun onTouchEvent(event: MotionEvent): Boolean {
    if (!interactive || !worldMode) return super.onTouchEvent(event)
    when (event.actionMasked) {
      MotionEvent.ACTION_DOWN -> {
        pointerId = event.getPointerId(0); lastTouchX = event.x; lastTouchY = event.y; dragged = false
        parent?.requestDisallowInterceptTouchEvent(true)
      }
      MotionEvent.ACTION_MOVE -> {
        val index = event.findPointerIndex(pointerId)
        if (index >= 0) {
          val x = event.getX(index); val y = event.getY(index)
          val dx = x - lastTouchX; val dy = y - lastTouchY
          if (kotlin.math.abs(dx) + kotlin.math.abs(dy) > 0.5f) dragged = true
          moveCamera(dx, dy); lastTouchX = x; lastTouchY = y
        }
      }
      MotionEvent.ACTION_POINTER_UP -> {
        if (event.getPointerId(event.actionIndex) == pointerId) {
          val index = if (event.actionIndex == 0) 1 else 0
          pointerId = event.getPointerId(index); lastTouchX = event.getX(index); lastTouchY = event.getY(index)
        }
      }
      MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
        if (event.actionMasked == MotionEvent.ACTION_UP && dragged) {
          val index = event.findPointerIndex(pointerId)
          if (index >= 0) moveCamera(event.getX(index) - lastTouchX, event.getY(index) - lastTouchY)
        }
        pointerId = -1; resumeAt = SystemClock.uptimeMillis() + 1000
        parent?.requestDisallowInterceptTouchEvent(false)
        if (event.actionMasked == MotionEvent.ACTION_UP && !dragged) performClick()
      }
    }
    return true
  }

  override fun performClick(): Boolean { super.performClick(); return true }

  private fun fill(canvas: Canvas, path: Path, color: Int) {
    paint.style = Paint.Style.FILL; paint.color = color
    canvas.drawPath(path, paint)
  }
  private fun stroke(canvas: Canvas, path: Path, color: Int, width: Float) {
    paint.style = Paint.Style.STROKE; paint.color = color; paint.strokeWidth = width
    canvas.drawPath(path, paint)
  }
  private fun marker(canvas: Canvas, x: Float, y: Float, radius: Float) {
    paint.style = Paint.Style.FILL; paint.color = Color.WHITE
    canvas.drawCircle(x, y, radius + 4, paint)
    paint.color = colors[8]; canvas.drawCircle(x, y, radius, paint)
  }

  private fun drawGeometry(canvas: Canvas, g: Geometry) {
    fill(canvas, g.parks, colors[2]); fill(canvas, g.buildings, colors[1]); fill(canvas, g.water, colors[3])
    if (g.highwayWidth > 0f) {
      stroke(canvas, g.highway, colors[4], g.highwayWidth + 6f)
      stroke(canvas, g.highway, colors[9], g.highwayWidth)
      stroke(canvas, g.highway, colors[11], 3f)
      paint.pathEffect = laneDashes
      stroke(canvas, g.highwayLanes, colors[10], 1.5f)
      paint.pathEffect = null
    }
    stroke(canvas, g.roads, colors[4], 10f); stroke(canvas, g.major, colors[4], 18f)
    stroke(canvas, g.bridges, colors[4], 22f)
    stroke(canvas, g.roads, colors[5], 7f); stroke(canvas, g.major, colors[6], 13f)
    stroke(canvas, g.rings, colors[4], 18f)
    stroke(canvas, g.rings, colors[6], 13f)
    fill(canvas, g.islands, colors[2])
    stroke(canvas, g.paths, colors[5], 3f)
    fill(canvas, g.trees, colors[7])
    if (showRoute && g.hasRoute) {
      stroke(canvas, g.route, Color.WHITE, 13f); stroke(canvas, g.route, colors[8], 8f)
      marker(canvas, g.startX, g.startY, 8f); marker(canvas, g.endX, g.endY, 12f)
    }
    if (showLabels) {
      paint.style = Paint.Style.FILL; paint.color = colors[7]; paint.textSize = 22f
      paint.textAlign = Paint.Align.CENTER
      for (label in g.labels) canvas.drawText(label.text, label.x, label.y + 7f, paint)
    }
  }

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    canvas.drawColor(colors[0])
    val scale = mapScale()
    if (scale <= 0f) return
    if (!worldMode) {
      val g = geometry ?: return
      canvas.save()
      canvas.translate((width - 1024 * scale) / 2, (height - 1024 * scale) / 2)
      canvas.scale(scale, scale)
      drawGeometry(canvas, g)
      canvas.restore()
      return
    }
    for (tile in visibleTiles) {
      // Subtract in Double before converting to Canvas floats, retaining precision far from origin.
      val x = (width / 2.0 + (tile.x * 1024.0 - cameraX) * scale).toFloat()
      val y = (height / 2.0 + (tile.y * 1024.0 - cameraY) * scale).toFloat()
      if (x > width || y > height || x + 1024 * scale < 0 || y + 1024 * scale < 0) continue
      canvas.save()
      canvas.translate(x, y); canvas.scale(scale, scale)
      canvas.clipRect(0f, 0f, 1024f, 1024f)
      drawGeometry(canvas, tile.geometry)
      canvas.restore()
    }
  }
}
