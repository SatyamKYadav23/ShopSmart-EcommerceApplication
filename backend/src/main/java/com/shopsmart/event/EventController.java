package com.shopsmart.event;

import com.shopsmart.security.AuthenticatedUser;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/events")
@RequiredArgsConstructor
public class EventController {

    private final EventService eventService;

    @PostMapping
    @ResponseStatus(HttpStatus.ACCEPTED)
    public void track(
            @AuthenticationPrincipal AuthenticatedUser user,
            @Valid @RequestBody TrackEventRequest request
    ) {
        eventService.track(user.id(), request);
    }
}
