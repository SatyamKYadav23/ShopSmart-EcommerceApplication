package com.shopsmart.category;

import com.shopsmart.common.ConflictException;
import com.shopsmart.common.ResourceNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class CategoryService {

    private final CategoryRepository categoryRepository;

    @Transactional(readOnly = true)
    public List<CategoryResponse> getAllCategories() {
        return categoryRepository.findAllWithProductCount().stream()
                .map(p -> new CategoryResponse(
                        p.getId(),
                        p.getName(),
                        p.getSlug(),
                        p.getProductCount() != null ? p.getProductCount() : 0L
                ))
                .toList();
    }

    @Transactional
    public CategoryResponse createCategory(CategoryRequest request) {
        String name = request.name().trim();
        String slug = SlugUtils.toSlug(name);

        if (categoryRepository.existsByNameIgnoreCase(name)) {
            throw new ConflictException("Category with name '" + name + "' already exists");
        }
        if (categoryRepository.existsBySlug(slug)) {
            throw new ConflictException("Category with slug '" + slug + "' already exists");
        }

        Category category = Category.builder()
                .name(name)
                .slug(slug)
                .build();

        Category saved = categoryRepository.save(category);
        return new CategoryResponse(saved.getId(), saved.getName(), saved.getSlug(), 0L);
    }

    @Transactional
    public CategoryResponse updateCategory(Long id, CategoryRequest request) {
        Category category = categoryRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Category not found with id: " + id));

        String newName = request.name().trim();
        String newSlug = SlugUtils.toSlug(newName);

        categoryRepository.findByNameIgnoreCase(newName).ifPresent(other -> {
            if (!other.getId().equals(id)) {
                throw new ConflictException("Category with name '" + newName + "' already exists");
            }
        });

        categoryRepository.findBySlug(newSlug).ifPresent(other -> {
            if (!other.getId().equals(id)) {
                throw new ConflictException("Category with slug '" + newSlug + "' already exists");
            }
        });

        category.setName(newName);
        category.setSlug(newSlug);

        Category saved = categoryRepository.save(category);
        long productCount = categoryRepository.countActiveProductsByCategoryId(id);
        return new CategoryResponse(saved.getId(), saved.getName(), saved.getSlug(), productCount);
    }

    @Transactional
    public void deleteCategory(Long id) {
        Category category = categoryRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Category not found with id: " + id));

        long totalProducts = categoryRepository.countAllProductsByCategoryId(id);
        if (totalProducts > 0) {
            throw new ConflictException("Category has products");
        }

        categoryRepository.delete(category);
    }
}
