#import "RNFictionalMapView.h"
#import <react/renderer/components/FictionalMapSpec/ComponentDescriptors.h>
#import <react/renderer/components/FictionalMapSpec/Props.h>
#import <react/renderer/components/FictionalMapSpec/EventEmitters.h>
#import <QuartzCore/QuartzCore.h>
#include <cmath>
#include <algorithm>
#import <react/renderer/components/FictionalMapSpec/RCTComponentViewHelpers.h>

using namespace facebook::react;

static UIColor *MapColor(NSString *hex) {
  unsigned int rgb = 0;
  if (![hex isKindOfClass:NSString.class] || hex.length != 7) return UIColor.clearColor;
  [[NSScanner scannerWithString:[hex substringFromIndex:1]] scanHexInt:&rgb];
  return [UIColor colorWithRed:((rgb >> 16) & 255) / 255.0
                        green:((rgb >> 8) & 255) / 255.0 blue:(rgb & 255) / 255.0 alpha:1];
}
static UIBezierPath *Rectangles(NSArray *rects) {
  UIBezierPath *path = [UIBezierPath bezierPath];
  for (NSDictionary *r in rects) {
    CGRect rect = CGRectMake([r[@"x"] doubleValue], [r[@"y"] doubleValue],
                             [r[@"w"] doubleValue], [r[@"h"] doubleValue]);
    [path appendPath:[UIBezierPath bezierPathWithRoundedRect:rect cornerRadius:3]];
  }
  return path;
}
static CGPoint Node(NSArray *nodes, NSInteger index) {
  NSArray *p = nodes[index];
  return CGPointMake([p[0] doubleValue], [p[1] doubleValue]);
}

static UIBezierPath *Polyline(NSArray *points) {
  UIBezierPath *path = [UIBezierPath bezierPath];
  for (NSUInteger i = 0; i < points.count; i++) {
    CGPoint point = Node(points, i);
    if (i == 0) [path moveToPoint:point]; else [path addLineToPoint:point];
  }
  return path;
}

@interface FMGeometry : NSObject
@property(nonatomic, strong) UIBezierPath *water;
@property(nonatomic, strong) UIBezierPath *buildings;
@property(nonatomic, strong) UIBezierPath *parks;
@property(nonatomic, strong) UIBezierPath *roads;
@property(nonatomic, strong) UIBezierPath *major;
@property(nonatomic, strong) UIBezierPath *bridges;
@property(nonatomic, strong) UIBezierPath *route;
@property(nonatomic, strong) UIBezierPath *highway;
@property(nonatomic, strong) UIBezierPath *highwayLanes;
@property(nonatomic) CGFloat highwayWidth;
@property(nonatomic, strong) UIBezierPath *rings;
@property(nonatomic, strong) UIBezierPath *islands;
@property(nonatomic, strong) UIBezierPath *trees;
@property(nonatomic, strong) UIBezierPath *paths;
@property(nonatomic, copy) NSArray<NSDictionary *> *labels;
@property(nonatomic) CGPoint start;
@property(nonatomic) CGPoint end;
@property(nonatomic) BOOL hasRoute;
- (instancetype)initWithScene:(NSDictionary *)json;
@end
@implementation FMGeometry
- (instancetype)initWithScene:(NSDictionary *)json {
  if (![json isKindOfClass:NSDictionary.class] || [json[@"version"] integerValue] != 2 ||
      [json[@"size"] integerValue] != 1024) return nil;
  if (!(self = [super init])) return nil;
  NSArray *nodes = json[@"nodes"];
  NSArray *river = json[@"river"];
  if (!nodes.count) return nil;
  CGFloat halfWidth = [json[@"riverWidth"] doubleValue] / 2;
  self.water = [UIBezierPath bezierPath];
  for (NSUInteger i = 0; i < river.count; i++) {
    CGPoint p = Node(river, i); p.x -= halfWidth;
    if (i == 0) [self.water moveToPoint:p]; else [self.water addLineToPoint:p];
  }
  for (NSInteger i = (NSInteger)river.count - 1; i >= 0; i--) {
    CGPoint p = Node(river, i); p.x += halfWidth; [self.water addLineToPoint:p];
  }
  [self.water closePath];
  NSArray *highway = json[@"highway"];
  self.highwayWidth = [json[@"highwayWidth"] doubleValue];
  self.highway = [UIBezierPath bezierPath];
  self.highwayLanes = [UIBezierPath bezierPath];
  for (NSUInteger i = 0; i < highway.count; i++) {
    CGPoint p = Node(highway, i);
    if (i == 0) [self.highway moveToPoint:p]; else [self.highway addLineToPoint:p];
  }
  BOOL horizontal = [json[@"highwayOrientation"] isEqual:@"horizontal"];
  for (NSInteger side = -1; side <= 1; side += 2) {
    for (NSUInteger i = 0; i < highway.count; i++) {
      CGPoint p = Node(highway, i);
      if (horizontal) p.y += side * self.highwayWidth / 4;
      else p.x += side * self.highwayWidth / 4;
      if (i == 0) [self.highwayLanes moveToPoint:p]; else [self.highwayLanes addLineToPoint:p];
    }
  }
  CGFloat dashes[] = {12, 10};
  [self.highwayLanes setLineDash:dashes count:2 phase:0];
  self.buildings = Rectangles(json[@"buildings"]); self.parks = Rectangles(json[@"parks"]);
  self.roads = [UIBezierPath bezierPath]; self.major = [UIBezierPath bezierPath];
  self.bridges = [UIBezierPath bezierPath];
  self.rings = [UIBezierPath bezierPath]; self.islands = [UIBezierPath bezierPath];
  NSMutableDictionary<NSNumber *, NSNumber *> *radii = [NSMutableDictionary new];
  for (NSDictionary *ring in json[@"roundabouts"]) {
    NSNumber *node = ring[@"node"];
    CGFloat r = [ring[@"radius"] doubleValue];
    radii[node] = @(r);
    CGPoint point = Node(nodes, node.integerValue);
    [self.rings appendPath:[UIBezierPath bezierPathWithOvalInRect:CGRectMake(point.x-r, point.y-r, 2*r, 2*r)]];
    r -= 7;
    [self.islands appendPath:[UIBezierPath bezierPathWithOvalInRect:CGRectMake(point.x-r, point.y-r, 2*r, 2*r)]];
  }
  self.trees = [UIBezierPath bezierPath]; self.paths = [UIBezierPath bezierPath];
  for (NSArray *tree in json[@"trees"]) {
    CGFloat x = [tree[0] doubleValue], y = [tree[1] doubleValue], r = [tree[2] doubleValue];
    [self.trees appendPath:[UIBezierPath bezierPathWithOvalInRect:CGRectMake(x-r, y-r, 2*r, 2*r)]];
  }
  for (NSArray *path in json[@"paths"]) [self.paths appendPath:Polyline(path)];
  for (NSDictionary *road in json[@"roads"]) {
    CGPoint a = Node(nodes, [road[@"a"] integerValue]);
    CGPoint b = Node(nodes, [road[@"b"] integerValue]);
    UIBezierPath *path = [road[@"major"] boolValue] ? self.major : self.roads;
    double dx = b.x - a.x, dy = b.y - a.y, length = std::hypot(dx, dy);
    double start = [radii[road[@"a"]] doubleValue] / length, end = [radii[road[@"b"]] doubleValue] / length;
    [path moveToPoint:CGPointMake(a.x + dx * start, a.y + dy * start)];
    [path addLineToPoint:CGPointMake(b.x - dx * end, b.y - dy * end)];
    if ([road[@"bridge"] boolValue]) { [self.bridges moveToPoint:a]; [self.bridges addLineToPoint:b]; }
  }
  NSArray *route = json[@"route"];
  self.route = [UIBezierPath bezierPath];
  for (NSUInteger i = 0; i < route.count; i++) {
    CGPoint p = Node(nodes, [route[i] integerValue]);
    if (i == 0) [self.route moveToPoint:p]; else [self.route addLineToPoint:p];
  }
  self.hasRoute = route.count > 1;
  if (self.hasRoute) {
    self.start = Node(nodes, [route.firstObject integerValue]);
    self.end = Node(nodes, [route.lastObject integerValue]);
  }
  NSArray *routeLine = json[@"routeLine"];
  if (routeLine.count > 1) {
    self.route = Polyline(routeLine);
    self.start = Node(routeLine, 0); self.end = Node(routeLine, routeLine.count - 1);
  }
  self.labels = json[@"labels"];
  return self;
}
@end

@interface FMMapTile : NSObject
@property(nonatomic) NSInteger x;
@property(nonatomic) NSInteger y;
@property(nonatomic, strong) FMGeometry *geometry;
@end
@implementation FMMapTile
@end

@protocol FMFrameReceiving <NSObject>
- (void)advanceFrame:(CADisplayLink *)link;
@end
@interface FMFrameTarget : NSObject
@property(nonatomic, weak) id<FMFrameReceiving> target;
- (void)tick:(CADisplayLink *)link;
@end
@implementation FMFrameTarget
- (void)tick:(CADisplayLink *)link { [self.target advanceFrame:link]; }
@end

@interface FMCanvasView : UIView <FMFrameReceiving>
@property(nonatomic, strong) FMGeometry *geometry;
@property(nonatomic, copy) NSArray<FMMapTile *> *tiles;
@property(nonatomic, strong) NSMutableDictionary<NSString *, FMGeometry *> *tileCache;
@property(nonatomic, strong) NSMutableArray<NSString *> *tileOrder;
@property(nonatomic, copy) NSString *worldKey;
@property(nonatomic) BOOL worldMode;
@property(nonatomic) double cameraX;
@property(nonatomic) double cameraY;
@property(nonatomic) NSInteger activeTileX;
@property(nonatomic) NSInteger activeTileY;
@property(nonatomic) NSInteger requestedTileX;
@property(nonatomic) NSInteger requestedTileY;
@property(nonatomic, copy) void (^onViewportRequest)(NSString *, NSInteger, NSInteger);
@property(nonatomic, strong) UIPanGestureRecognizer *pan;
@property(nonatomic, copy) NSDictionary<NSString *, UIColor *> *colors;
@property(nonatomic, copy) NSDictionary *labelAttributes;
@property(nonatomic, strong) CADisplayLink *displayLink;
@property(nonatomic) double autoPanSpeed;
@property(nonatomic) double autoPanX;
@property(nonatomic) double autoPanY;
@property(nonatomic) CFTimeInterval lastFrame;
@property(nonatomic) CFTimeInterval resumeAt;
@property(nonatomic) BOOL touching;
@property(nonatomic) BOOL appActive;
@property(nonatomic) BOOL showLabels;
@property(nonatomic) BOOL showRoute;
- (void)updateAnimation;
- (void)moveCamera:(CGPoint)delta;
- (void)setSceneJSON:(NSString *)value;
- (void)setPaletteJSON:(NSString *)value;
- (void)setMapInteractive:(BOOL)enabled;
@end

@implementation FMCanvasView
- (instancetype)initWithFrame:(CGRect)frame {
  if (self = [super initWithFrame:frame]) {
    self.appActive = UIApplication.sharedApplication.applicationState == UIApplicationStateActive;
    [[NSNotificationCenter defaultCenter] addObserver:self selector:@selector(appPaused:)
      name:UIApplicationWillResignActiveNotification object:nil];
    [[NSNotificationCenter defaultCenter] addObserver:self selector:@selector(appResumed:)
      name:UIApplicationDidBecomeActiveNotification object:nil];
    self.opaque = YES;
    self.userInteractionEnabled = NO;
    self.isAccessibilityElement = NO;
    self.contentMode = UIViewContentModeRedraw;
    self.showLabels = YES;
    self.tiles = @[];
    self.tileCache = [NSMutableDictionary new];
    self.tileOrder = [NSMutableArray new];
    self.worldKey = @"";
    self.cameraX = 512; self.cameraY = 512;
    self.pan = [[UIPanGestureRecognizer alloc] initWithTarget:self action:@selector(handlePan:)];
    self.pan.enabled = NO;
    [self addGestureRecognizer:self.pan];
    [self setPaletteJSON:@"{\"land\":\"#F3F1EB\",\"building\":\"#E2DFD6\",\"park\":\"#C8DDB8\",\"water\":\"#ACD6E4\",\"roadCasing\":\"#DAD5CA\",\"road\":\"#FFFFFF\",\"arterial\":\"#F9E5AF\",\"label\":\"#52694E\",\"route\":\"#377AF5\",\"highway\":\"#89969D\",\"highwayMarking\":\"#FFFFFF\",\"highwayMedian\":\"#E9CF8D\"}"];
  }
  return self;
}
- (void)dealloc {
  [_displayLink invalidate];
  [[NSNotificationCenter defaultCenter] removeObserver:self];
}
- (void)appPaused:(NSNotification *)note { self.appActive = NO; [self updateAnimation]; }
- (void)appResumed:(NSNotification *)note { self.appActive = YES; [self updateAnimation]; }
- (void)setHidden:(BOOL)hidden { [super setHidden:hidden]; [self updateAnimation]; }
- (void)didMoveToWindow { [super didMoveToWindow]; [self updateAnimation]; }
- (void)updateAnimation {
  BOOL running = self.window && !self.hidden && self.appActive && self.worldMode && self.autoPanSpeed > 0 &&
    (self.autoPanX != 0 || self.autoPanY != 0);
  if (running && !self.displayLink) {
    FMFrameTarget *target = [FMFrameTarget new]; target.target = self;
    self.displayLink = [CADisplayLink displayLinkWithTarget:target selector:@selector(tick:)];
    [self.displayLink addToRunLoop:NSRunLoop.mainRunLoop forMode:NSRunLoopCommonModes];
  } else if (!running) {
    [self.displayLink invalidate]; self.displayLink = nil; self.lastFrame = 0;
  }
}
- (void)setAutoPanSpeed:(double)value { _autoPanSpeed = std::isfinite(value) ? MAX(0, value) : 0; [self updateAnimation]; }
- (void)setAutoPanX:(double)value { _autoPanX = std::isfinite(value) ? value : 0; [self updateAnimation]; }
- (void)setAutoPanY:(double)value { _autoPanY = std::isfinite(value) ? value : 0; [self updateAnimation]; }
- (void)advanceFrame:(CADisplayLink *)link {
  if (self.lastFrame && !self.touching && CACurrentMediaTime() >= self.resumeAt) {
    double dt = std::clamp(link.timestamp - self.lastFrame, 0.0, 0.05);
    [self moveCamera:CGPointMake(-self.autoPanX * self.autoPanSpeed * dt, -self.autoPanY * self.autoPanSpeed * dt)];
  }
  self.lastFrame = link.timestamp;
}
- (void)touchesBegan:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)event {
  self.touching = YES; [super touchesBegan:touches withEvent:event];
}
- (void)finishTouch { self.touching = NO; self.resumeAt = CACurrentMediaTime() + 1; }
- (void)touchesEnded:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)event {
  if (event.allTouches.count <= touches.count) [self finishTouch];
  [super touchesEnded:touches withEvent:event];
}
- (void)touchesCancelled:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)event {
  // Recognition cancels UIView touches; keep paused until the pan ends.
  if (self.pan.state != UIGestureRecognizerStateBegan && self.pan.state != UIGestureRecognizerStateChanged) [self finishTouch];
  [super touchesCancelled:touches withEvent:event];
}
- (void)setPaletteJSON:(NSString *)value {
  NSDictionary *json = [NSJSONSerialization JSONObjectWithData:[value dataUsingEncoding:NSUTF8StringEncoding]
                                                       options:0 error:nil];
  if (![json isKindOfClass:NSDictionary.class]) return;
  NSMutableDictionary *colors = [NSMutableDictionary new];
  for (NSString *key in @[@"land", @"building", @"park", @"water", @"roadCasing", @"road", @"arterial", @"label", @"route", @"highway", @"highwayMarking", @"highwayMedian"]) {
    if (![json[key] isKindOfClass:NSString.class]) return;
    colors[key] = MapColor(json[key]);
  }
  self.colors = colors;
  self.labelAttributes = @{NSFontAttributeName: [UIFont systemFontOfSize:22],
                           NSForegroundColorAttributeName: colors[@"label"]};
  [self setNeedsDisplay];
}

- (void)setMapInteractive:(BOOL)enabled {
  if (!enabled) [self finishTouch];
  self.userInteractionEnabled = enabled;
  self.pan.enabled = enabled;
}
- (void)setSceneJSON:(NSString *)value {
  if (!value || value.length > 2000000) {
    self.geometry = nil; self.tiles = @[]; self.worldMode = NO; self.worldKey = @"";
    [self.tileCache removeAllObjects]; [self.tileOrder removeAllObjects];
    [self.pan setTranslation:CGPointZero inView:self];
    [self updateAnimation]; [self setNeedsDisplay]; return;
  }
  NSDictionary *json = [NSJSONSerialization JSONObjectWithData:[value dataUsingEncoding:NSUTF8StringEncoding] options:0 error:nil];
  if (![json isKindOfClass:NSDictionary.class]) return;
  if ([json[@"version"] integerValue] == 3) {
    NSString *key = json[@"worldKey"];
    NSInteger tx = [json[@"tileX"] integerValue], ty = [json[@"tileY"] integerValue];
    NSArray *tileArray = json[@"tiles"];
    if (![key isKindOfClass:NSString.class] || labs(tx) >= 1000000 || labs(ty) >= 1000000 || tileArray.count != 9) return;
    BOOL reset = !self.worldMode || ![self.worldKey isEqualToString:key];
    if (reset) { [self.tileCache removeAllObjects]; [self.tileOrder removeAllObjects]; }
    NSMutableArray *next = [NSMutableArray new];
    NSMutableSet *seen = [NSMutableSet new];
    for (NSDictionary *tile in tileArray) {
      NSInteger x = [tile[@"x"] integerValue], y = [tile[@"y"] integerValue];
      if (labs(x - tx) > 1 || labs(y - ty) > 1) return;
      NSString *tileKey = [NSString stringWithFormat:@"%ld,%ld", (long)x, (long)y];
      if ([seen containsObject:tileKey]) return;
      [seen addObject:tileKey];
      FMGeometry *g = self.tileCache[tileKey];
      if (!g) { g = [[FMGeometry alloc] initWithScene:tile[@"scene"]]; if (!g) return; self.tileCache[tileKey] = g; }
      [self.tileOrder removeObject:tileKey]; [self.tileOrder addObject:tileKey];
      FMMapTile *entry = [FMMapTile new]; entry.x = x; entry.y = y; entry.geometry = g; [next addObject:entry];
    }
    while (self.tileOrder.count > 25) {
      [self.tileCache removeObjectForKey:self.tileOrder.firstObject]; [self.tileOrder removeObjectAtIndex:0];
    }
    self.tiles = next; self.geometry = nil; self.worldMode = YES; self.worldKey = key;
    self.activeTileX = tx; self.activeTileY = ty;
    if (reset) {
      self.cameraX = 512; self.cameraY = 512; self.requestedTileX = 0; self.requestedTileY = 0;
      [self.pan setTranslation:CGPointZero inView:self];
    }
  } else {
    FMGeometry *g = [[FMGeometry alloc] initWithScene:json];
    if (!g) return;
    self.geometry = g; self.tiles = @[]; self.worldMode = NO; self.worldKey = @"";
    [self.tileCache removeAllObjects]; [self.tileOrder removeAllObjects];
  }
  [self updateAnimation];
  [self setNeedsDisplay];
}
- (CGFloat)mapScale { return MAX(self.bounds.size.width / 1024, self.bounds.size.height / 1024); }
- (void)handlePan:(UIPanGestureRecognizer *)recognizer {
  if (recognizer.state == UIGestureRecognizerStateBegan) self.touching = YES;
  if (recognizer.state == UIGestureRecognizerStateEnded || recognizer.state == UIGestureRecognizerStateCancelled ||
      recognizer.state == UIGestureRecognizerStateFailed) [self finishTouch];
  if (recognizer.state != UIGestureRecognizerStateBegan && recognizer.state != UIGestureRecognizerStateChanged &&
      recognizer.state != UIGestureRecognizerStateEnded) return;
  CGPoint delta = [recognizer translationInView:self];
  [recognizer setTranslation:CGPointZero inView:self];
  [self moveCamera:delta];
}
- (void)moveCamera:(CGPoint)delta {
  if (!self.worldMode || !self.tiles.count) return;
  CGFloat scale = [self mapScale]; if (scale <= 0) return;
  double halfW = self.bounds.size.width / (2 * scale), halfH = self.bounds.size.height / (2 * scale);
  double limit = 999999 * 1024.0;
  self.cameraX = std::clamp(std::clamp(self.cameraX - delta.x / scale,
    (self.activeTileX - 1) * 1024.0 + halfW, (self.activeTileX + 2) * 1024.0 - halfW), -limit, limit);
  self.cameraY = std::clamp(std::clamp(self.cameraY - delta.y / scale,
    (self.activeTileY - 1) * 1024.0 + halfH, (self.activeTileY + 2) * 1024.0 - halfH), -limit, limit);
  NSInteger x = (NSInteger)std::floor(self.cameraX / 1024), y = (NSInteger)std::floor(self.cameraY / 1024);
  if (x != self.requestedTileX || y != self.requestedTileY) {
    self.requestedTileX = x; self.requestedTileY = y;
    if (self.onViewportRequest) self.onViewportRequest(self.worldKey, x, y);
  }
  [self setNeedsDisplay];
}
- (void)stroke:(UIBezierPath *)path color:(UIColor *)color width:(CGFloat)width {
  [color setStroke]; path.lineWidth = width;
  path.lineCapStyle = kCGLineCapRound; path.lineJoinStyle = kCGLineJoinRound; [path stroke];
}
- (void)marker:(CGPoint)point radius:(CGFloat)radius {
  [UIColor.whiteColor setFill];
  [[UIBezierPath bezierPathWithOvalInRect:CGRectMake(point.x - radius - 4, point.y - radius - 4,
                                                     2 * radius + 8, 2 * radius + 8)] fill];
  [self.colors[@"route"] setFill];
  [[UIBezierPath bezierPathWithOvalInRect:CGRectMake(point.x - radius, point.y - radius,
                                                     2 * radius, 2 * radius)] fill];
}
- (void)drawGeometry:(FMGeometry *)g {
  [self.colors[@"park"] setFill]; [g.parks fill];
  [self.colors[@"building"] setFill]; [g.buildings fill];
  [self.colors[@"water"] setFill]; [g.water fill];
  if (g.highwayWidth > 0) {
    [self stroke:g.highway color:self.colors[@"roadCasing"] width:g.highwayWidth + 6];
    [self stroke:g.highway color:self.colors[@"highway"] width:g.highwayWidth];
    [self stroke:g.highway color:self.colors[@"highwayMedian"] width:3];
    [self stroke:g.highwayLanes color:self.colors[@"highwayMarking"] width:1.5];
  }
  [self stroke:g.roads color:self.colors[@"roadCasing"] width:10];
  [self stroke:g.major color:self.colors[@"roadCasing"] width:18];
  [self stroke:g.bridges color:self.colors[@"roadCasing"] width:22];
  [self stroke:g.roads color:self.colors[@"road"] width:7];
  [self stroke:g.major color:self.colors[@"arterial"] width:13];
  [self stroke:g.rings color:self.colors[@"roadCasing"] width:18];
  [self stroke:g.rings color:self.colors[@"arterial"] width:13];
  [self.colors[@"park"] setFill]; [g.islands fill];
  [self stroke:g.paths color:self.colors[@"road"] width:3];
  [self.colors[@"label"] setFill]; [g.trees fill];
  if (self.showRoute && g.hasRoute) {
    [self stroke:g.route color:UIColor.whiteColor width:13];
    [self stroke:g.route color:self.colors[@"route"] width:8];
    [self marker:g.start radius:8]; [self marker:g.end radius:12];
  }
  if (self.showLabels) for (NSDictionary *label in g.labels) {
    NSString *text = label[@"text"];
    CGSize size = [text sizeWithAttributes:self.labelAttributes];
    [text drawAtPoint:CGPointMake([label[@"x"] doubleValue] - size.width / 2,
                                  [label[@"y"] doubleValue] - size.height / 2)
       withAttributes:self.labelAttributes];
  }
}
- (void)drawRect:(CGRect)rect {
  CGContextRef ctx = UIGraphicsGetCurrentContext();
  [self.colors[@"land"] setFill]; UIRectFill(self.bounds);
  CGFloat scale = [self mapScale]; if (scale <= 0) return;
  if (!self.worldMode) {
    if (!self.geometry) return;
    CGContextSaveGState(ctx);
    CGContextTranslateCTM(ctx, (self.bounds.size.width - 1024 * scale) / 2, (self.bounds.size.height - 1024 * scale) / 2);
    CGContextScaleCTM(ctx, scale, scale); [self drawGeometry:self.geometry]; CGContextRestoreGState(ctx);
    return;
  }
  for (FMMapTile *tile in self.tiles) {
    CGFloat x = self.bounds.size.width / 2 + (tile.x * 1024.0 - self.cameraX) * scale;
    CGFloat y = self.bounds.size.height / 2 + (tile.y * 1024.0 - self.cameraY) * scale;
    if (x > self.bounds.size.width || y > self.bounds.size.height || x + 1024 * scale < 0 || y + 1024 * scale < 0) continue;
    CGContextSaveGState(ctx); CGContextTranslateCTM(ctx, x, y); CGContextScaleCTM(ctx, scale, scale);
    CGContextClipToRect(ctx, CGRectMake(0, 0, 1024, 1024)); [self drawGeometry:tile.geometry]; CGContextRestoreGState(ctx);
  }
}
@end

@interface RNFictionalMapView () <RCTRNFictionalMapViewProtocol>
- (void)requestViewport:(NSString *)key x:(NSInteger)x y:(NSInteger)y;
@end
@implementation RNFictionalMapView {
  FMCanvasView *_canvas;
}
+ (ComponentDescriptorProvider)componentDescriptorProvider {
  return concreteComponentDescriptorProvider<RNFictionalMapComponentDescriptor>();
}
- (instancetype)initWithFrame:(CGRect)frame {
  if (self = [super initWithFrame:frame]) {
    static const auto defaultProps = std::make_shared<const RNFictionalMapProps>();
    _props = defaultProps;
    _canvas = [[FMCanvasView alloc] initWithFrame:self.bounds];
    __weak RNFictionalMapView *weakSelf = self;
    _canvas.onViewportRequest = ^(NSString *key, NSInteger x, NSInteger y) { [weakSelf requestViewport:key x:x y:y]; };
    self.contentView = _canvas;
  }
  return self;
}
- (void)requestViewport:(NSString *)key x:(NSInteger)x y:(NSInteger)y {
  if (!_eventEmitter) return;
  RNFictionalMapEventEmitter::OnViewportRequest payload;
  payload.worldKey = std::string([key UTF8String]); payload.tileX = (int)x; payload.tileY = (int)y;
  static_cast<const RNFictionalMapEventEmitter &>(*_eventEmitter).onViewportRequest(payload);
}
- (void)updateProps:(Props::Shared const &)props oldProps:(Props::Shared const &)oldProps {
  const auto &oldMap = *std::static_pointer_cast<const RNFictionalMapProps>(_props);
  const auto &newMap = *std::static_pointer_cast<const RNFictionalMapProps>(props);
  if (oldMap.sceneJSON != newMap.sceneJSON) {
    [_canvas setSceneJSON:[NSString stringWithUTF8String:newMap.sceneJSON.c_str()]];
  }
  if (oldMap.paletteJSON != newMap.paletteJSON) {
    [_canvas setPaletteJSON:[NSString stringWithUTF8String:newMap.paletteJSON.c_str()]];
  }
  [_canvas setMapInteractive:newMap.interactive];
  _canvas.autoPanSpeed = newMap.autoPanSpeed;
  _canvas.autoPanX = newMap.autoPanX;
  _canvas.autoPanY = newMap.autoPanY;
  _canvas.showLabels = newMap.showLabels;
  _canvas.showRoute = newMap.showRoute;
  [_canvas setNeedsDisplay];
  [super updateProps:props oldProps:oldProps];
}
- (void)prepareForRecycle {
  [super prepareForRecycle];
  _canvas.autoPanSpeed = 0;
  [_canvas setSceneJSON:nil];
  // Fabric can reuse this view for identical props. Force scene/palette to be applied again.
  static const auto defaultProps = std::make_shared<const RNFictionalMapProps>();
  _props = defaultProps;
}
@end
