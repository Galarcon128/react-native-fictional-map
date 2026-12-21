package com.fictionalmap

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.WritableMap
import com.facebook.react.uimanager.events.Event

internal class ViewportRequestEvent(surfaceId: Int, viewTag: Int,
  private val worldKey: String, private val tileX: Int, private val tileY: Int
) : Event<ViewportRequestEvent>(surfaceId, viewTag) {
  override fun getEventName() = "topViewportRequest"
  override fun getEventData(): WritableMap = Arguments.createMap().apply {
    putString("worldKey", worldKey); putInt("tileX", tileX); putInt("tileY", tileY)
  }
}
