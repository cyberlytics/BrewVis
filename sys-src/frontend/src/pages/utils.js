//dynamodb gibt decimals teils als string zurück - deswegen Number() statt ===1
export function parseBool(val) {
    if (val === null || val === undefined) return false
    return Number(val) === 1
}

export function timeAgo(isoString) {
    if (!isoString) return "--"
    const diff = Math.floor((Date.now() - new Date(isoString)) / 1000)
    if (diff < 60)   return `vor ${diff}s`
    if (diff < 3600) return `vor ${Math.floor(diff / 60)}min`
    return `vor ${Math.floor(diff / 3600)}h`
}