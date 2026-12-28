/**
 * Browser translators (Chrome's "Translate this page") swap text nodes for
 * <font> elements that React does not know about. When React later removes or
 * moves one of those nodes it throws "Failed to execute 'removeChild'" and the
 * whole app unmounts to a blank page. This is a known React issue (#11538).
 *
 * The guard makes the two DOM calls forgiving when the node has already been
 * moved by someone else: React keeps running and the page stays translated.
 */
export function guardAgainstTranslators(proto: typeof Node.prototype = Node.prototype): void {
  const marked = proto as typeof proto & { __translateGuard?: true };
  if (marked.__translateGuard) return;
  marked.__translateGuard = true;

  const removeChild = proto.removeChild;
  proto.removeChild = function <T extends Node>(this: Node, child: T): T {
    if (child.parentNode !== this) {
      child.parentNode?.removeChild(child);
      return child;
    }
    return removeChild.call(this, child) as T;
  };

  const insertBefore = proto.insertBefore;
  proto.insertBefore = function <T extends Node>(this: Node, node: T, ref: Node | null): T {
    if (ref && ref.parentNode !== this) {
      return insertBefore.call(this, node, null) as T;
    }
    return insertBefore.call(this, node, ref) as T;
  };
}
