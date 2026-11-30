/**
 * Pages are stored in the FastCGI cache with the Set-Cookie headers of the visitor
 * who filled the cache. Those cookies go only to that visitor: a page served from
 * the cache is sent without them.
 */
function stripCachedCookies(r) {
    if (!['', 'MISS', 'BYPASS', 'EXPIRED'].includes(r.variables.upstream_cache_status || '')) {
        delete r.headersOut['Set-Cookie'];
    }
}

/**
 * Marketing parameters that do not change the page: Google Ads, Google Analytics,
 * Meta, Microsoft, TikTok, X, LinkedIn, Instagram, Mailchimp, Yandex and Google
 * Merchant. Each ad click has a new value, so with them in the cache key no paid
 * visit is served from the cache (flywp/flywp-client-issues#126).
 */
var TRACKING_PARAMETER = /^(utm_[a-z0-9_]+|gclid|gclsrc|gbraid|wbraid|gad_[a-z0-9_]+|dclid|fbclid|msclkid|ttclid|twclid|li_fat_id|igshid|mc_cid|mc_eid|_ga|_gl|srsltid|yclid)$/i;

/**
 * Splits the query string into the parameters that stay and a flag for the
 * marketing parameters that were removed. The other parameters keep their order
 * and their exact text.
 */
function splitArgs(r) {
    var args = r.variables.args || '';
    var kept = [];
    var removed = false;

    if (args === '') {
        return { kept: '', removed: false };
    }

    args.split('&').forEach(function (pair) {
        if (TRACKING_PARAMETER.test(pair.split('=')[0])) {
            removed = true;
        } else {
            kept.push(pair);
        }
    });

    return { kept: kept.join('&'), removed: removed };
}

/** $fly_js_query: "1" when other query parameters are left, "0" when none are left. */
function queryFlag(r) {
    return splitArgs(r).kept === '' ? '0' : '1';
}

/** $fly_js_tracking: "1" when marketing parameters were removed, "0" when not. */
function trackingFlag(r) {
    return splitArgs(r).removed ? '1' : '0';
}

/**
 * $fly_js_uri: the request URI without the marketing parameters. It is empty when nothing
 * was removed, and common/http.conf then uses $request_uri byte for byte.
 */
function cacheUri(r) {
    var args = splitArgs(r);

    if (!args.removed) {
        return '';
    }

    var path = r.variables.request_uri.split('?')[0];

    return args.kept === '' ? path : path + '?' + args.kept;
}

export default { stripCachedCookies, queryFlag, trackingFlag, cacheUri };
