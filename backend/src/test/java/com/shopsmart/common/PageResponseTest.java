package com.shopsmart.common;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class PageResponseTest {

    @Test
    @DisplayName("PageResponse.from correctly maps Spring Data Page")
    void fromMapsPageCorrectly() {
        List<String> items = List.of("alpha", "beta", "gamma");
        Page<String> page = new PageImpl<>(items, PageRequest.of(1, 3), 10);

        PageResponse<String> response = PageResponse.from(page);

        assertThat(response.content()).containsExactly("alpha", "beta", "gamma");
        assertThat(response.page()).isEqualTo(1);
        assertThat(response.size()).isEqualTo(3);
        assertThat(response.totalElements()).isEqualTo(10L);
        assertThat(response.totalPages()).isEqualTo(4);
        assertThat(response.last()).isFalse();
    }
}
