package com.fictionalmap

import com.facebook.react.module.annotations.ReactModule
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.ViewManagerDelegate
import com.facebook.react.uimanager.annotations.ReactProp
import com.facebook.react.viewmanagers.RNFictionalMapManagerDelegate
import com.facebook.react.viewmanagers.RNFictionalMapManagerInterface

@ReactModule(name = FictionalMapManager.NAME)
class FictionalMapManager : SimpleViewManager<FictionalMapView>(),
  RNFictionalMapManagerInterface<FictionalMapView> {
  private val mapDelegate = RNFictionalMapManagerDelegate(this)
  override fun getDelegate(): ViewManagerDelegate<FictionalMapView> = mapDelegate
  override fun getName() = NAME
  override fun createViewInstance(context: ThemedReactContext) = FictionalMapView(context)

  @ReactProp(name = "sceneJSON")
  override fun setSceneJSON(view: FictionalMapView, value: String?) = view.setScene(value)
  @ReactProp(name = "paletteJSON")
  override fun setPaletteJSON(view: FictionalMapView, value: String?) = view.setPalette(value)
  @ReactProp(name = "interactive", defaultBoolean = false)
  override fun setInteractive(view: FictionalMapView, value: Boolean) { view.interactive = value }

  @ReactProp(name = "autoPanSpeed")
  override fun setAutoPanSpeed(view: FictionalMapView, value: Double) { view.autoPanSpeed = value }
  @ReactProp(name = "autoPanX")
  override fun setAutoPanX(view: FictionalMapView, value: Double) { view.autoPanX = value }
  @ReactProp(name = "autoPanY")
  override fun setAutoPanY(view: FictionalMapView, value: Double) { view.autoPanY = value }

  override fun getExportedCustomDirectEventTypeConstants(): MutableMap<String, Any> =
    mutableMapOf("topViewportRequest" to mutableMapOf("registrationName" to "onViewportRequest"))

  @ReactProp(name = "showLabels", defaultBoolean = true)
  override fun setShowLabels(view: FictionalMapView, value: Boolean) { view.showLabels = value }
  @ReactProp(name = "showRoute", defaultBoolean = false)
  override fun setShowRoute(view: FictionalMapView, value: Boolean) { view.showRoute = value }

  companion object { const val NAME = "RNFictionalMap" }
}
