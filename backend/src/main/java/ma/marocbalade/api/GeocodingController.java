package ma.marocbalade.api;

import java.net.URI;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.util.UriComponentsBuilder;

@RestController
@CrossOrigin(origins = "http://localhost:4200")
public class GeocodingController {

    private static final long MIN_REQUEST_INTERVAL_MS = 1_000;
    private static final int CACHE_CAPACITY = 500;
    private static final ParameterizedTypeReference<List<Map<String, Object>>> RESULT_TYPE =
            new ParameterizedTypeReference<>() {};

    private final RestClient restClient;
    private final String nominatimUrl;
    private final Map<String, List<Map<String, Object>>> cache = new LinkedHashMap<>(64, 0.75f, true) {
        @Override
        protected boolean removeEldestEntry(Map.Entry<String, List<Map<String, Object>>> eldest) {
            return size() > CACHE_CAPACITY;
        }
    };
    private long nextRequestAt;

    public GeocodingController(@Value("${geocoding.nominatim-url:https://nominatim.openstreetmap.org/search}") String nominatimUrl) {
        this.nominatimUrl = nominatimUrl;
        this.restClient = RestClient.builder()
                .defaultHeader("User-Agent", "MarocEnBalade/0.1 (open-source Morocco travel map)")
                .build();
    }

    @GetMapping("/api/geocoding")
    public List<Map<String, Object>> searchMorocco(@RequestParam String query) {
        String normalized = query == null ? "" : query.trim().replaceAll("\\s+", " ");
        if (normalized.isBlank() || normalized.length() > 160) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "query must contain between 1 and 160 characters");
        }
        String key = normalized.toLowerCase(java.util.Locale.ROOT);
        synchronized (cache) {
            List<Map<String, Object>> cached = cache.get(key);
            if (cached != null) return cached;
        }

        waitForRequestSlot();
        URI uri = UriComponentsBuilder.fromUriString(nominatimUrl)
                .queryParam("q", normalized)
                .queryParam("countrycodes", "ma")
                .queryParam("format", "jsonv2")
                .queryParam("addressdetails", "1")
                .queryParam("limit", "1")
                .build()
                .encode()
                .toUri();
        List<Map<String, Object>> response = restClient.get()
                .uri(uri)
                .retrieve()
                .body(RESULT_TYPE);
        List<Map<String, Object>> results = response == null ? List.of() : response.stream()
                .filter(this::isMoroccanResult)
                .toList();
        synchronized (cache) {
            cache.put(key, results);
        }
        return results;
    }

    private boolean isMoroccanResult(Map<String, Object> result) {
        Object rawAddress = result.get("address");
        if (!(rawAddress instanceof Map<?, ?> address)) return false;
        return "ma".equalsIgnoreCase(String.valueOf(address.get("country_code")));
    }

    private void waitForRequestSlot() {
        synchronized (this) {
            long delay = nextRequestAt - System.currentTimeMillis();
            if (delay > 0) {
                try {
                    Thread.sleep(delay);
                } catch (InterruptedException exception) {
                    Thread.currentThread().interrupt();
                    throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "geocoding request interrupted");
                }
            }
            nextRequestAt = System.currentTimeMillis() + MIN_REQUEST_INTERVAL_MS;
        }
    }
}
