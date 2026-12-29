/**
 * Shared helpers for the tiny React element trees produced by the client test
 * harnesses. Hook scheduling stays local to each harness: the smoke test drives
 * one component instance, while the sync test runs several window sandboxes.
 */

/** Depth-first search for element nodes matching `predicate`. */
export function findNodes(node, predicate, out = []) {
  if (Array.isArray(node)) {
    for (const child of node) findNodes(child, predicate, out)
    return out
  }
  if (!node || typeof node !== 'object') return out
  if (predicate(node)) out.push(node)
  if (Array.isArray(node.children)) for (const child of node.children) findNodes(child, predicate, out)
  return out
}

/** Concatenate the text descendants of a rendered tree node. */
export function flatText(node) {
  if (node === null || node === undefined || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(flatText).join('')
  return flatText(node.children)
}
